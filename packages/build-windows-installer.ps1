[CmdletBinding()]
param(
    [string]$OutputDirectory = "portable",
    [string]$Compiler = "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe"
)
$ErrorActionPreference = "Stop"
$out=(Resolve-Path -LiteralPath $OutputDirectory).Path
$zip=Join-Path $out "Pixel-Civilization-Windows-x64.zip"
$version=(Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot "version.txt")).Trim()
if (!(Test-Path -LiteralPath $Compiler)) { throw "The Inno Setup compiler is required." }
$staging=Join-Path ([IO.Path]::GetTempPath()) ("PixelInstaller-"+[Guid]::NewGuid().ToString("N"))
$null=New-Item -ItemType Directory $staging
$cert=$null
try {
    Expand-Archive -LiteralPath $zip -DestinationPath $staging
    $game=Join-Path $staging "Pixel Civilization"
    if($env:PIXEL_WINDOWS_SIGNING_PFX_BASE64) {
        if(!$env:PIXEL_WINDOWS_SIGNING_PASSWORD) { throw "A signing password is required." }
        $pfx=Join-Path $staging "release.pfx"
        [IO.File]::WriteAllBytes($pfx,[Convert]::FromBase64String($env:PIXEL_WINDOWS_SIGNING_PFX_BASE64))
        $secret=ConvertTo-SecureString $env:PIXEL_WINDOWS_SIGNING_PASSWORD -AsPlainText -Force
        $cert=Import-PfxCertificate -FilePath $pfx -Password $secret -CertStoreLocation Cert:\CurrentUser\My
        if (!$cert.HasPrivateKey) { throw "The signing credential has no private key." }
        $signed=Set-AuthenticodeSignature -LiteralPath "$game\Pixel Civilization.exe" -Certificate $cert -HashAlgorithm SHA256 -TimestampServer "http://timestamp.digicert.com"
        if($signed.Status -ne "Valid") { throw "Windows game signature did not validate." }
    }
    $iss=Join-Path $PSScriptRoot "windows/DesktopPilot.iss"
    & $Compiler "/DPilotVersion=$version" "/DGameFiles=$game" "/DPilotOutput=$out" $iss
    if ($LASTEXITCODE -ne 0) { throw "Windows installer compilation failed." }
    $setup=Join-Path $out "Pixel-Civilization-Windows-Setup-x64.exe"
    if($cert) {
        $signed=Set-AuthenticodeSignature -LiteralPath $setup -Certificate $cert -HashAlgorithm SHA256 -TimestampServer "http://timestamp.digicert.com"
        if($signed.Status -ne "Valid") { throw "Windows installer signature did not validate." }
    }
    Get-FileHash -LiteralPath $setup -Algorithm SHA256
    Write-Output ("Installer bytes: " + (Get-Item -LiteralPath $setup).Length)
} finally {
    if($cert) { Remove-Item -LiteralPath ("Cert:\CurrentUser\My\"+$cert.Thumbprint) -ErrorAction SilentlyContinue }
    if ((Split-Path (Resolve-Path -LiteralPath $staging).Path -Leaf) -match '^PixelInstaller-[0-9a-f]{32}$') {
        Remove-Item -LiteralPath $staging -Recurse -Force
    }
}
