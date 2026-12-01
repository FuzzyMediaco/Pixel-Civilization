#ifndef PilotVersion
#define PilotVersion "1.0.0"
#endif
#ifndef GameFiles
#error GameFiles must point to the packaged Windows app
#endif
#ifndef PilotOutput
#error PilotOutput must point to the output directory
#endif

[Setup]
AppId={{B31679BB-DBAD-4C82-A30A-391CC538B22C}
AppName=Pixel Civilization
AppVersion={#PilotVersion}
AppPublisher=Pixel Civilization
AppPublisherURL=https://pixelcivilization.app/
DefaultDirName={localappdata}\Programs\Pixel Civilization
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#PilotOutput}
OutputBaseFilename=Pixel-Civilization-Windows-Setup-x64
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
UninstallDisplayIcon={app}\Pixel Civilization.exe
CloseApplications=yes

[Files]
Source: "{#GameFiles}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; Flags: unchecked

[Icons]
Name: "{autoprograms}\Pixel Civilization"; Filename: "{app}\Pixel Civilization.exe"
Name: "{autodesktop}\Pixel Civilization"; Filename: "{app}\Pixel Civilization.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\Pixel Civilization.exe"; Description: "Open Pixel Civilization"; Flags: nowait postinstall skipifsilent
