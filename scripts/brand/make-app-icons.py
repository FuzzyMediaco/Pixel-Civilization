"""Build the PC Blocks app icon and favicons from the opening title's own P and C letters.

From the repository root:  python3 scripts/brand/make-app-icons.py
Writes public/favicon.ico, favicon-32.png, favicon.png, apple-touch-icon.png,
pwa-192x192.png, pwa-512x512.png and pwa-maskable-512x512.png.
"""
from PIL import Image, ImageDraw, ImageFilter

LETTERS = "public/opening/letters/"
PAPER, LEAF = (250, 249, 241), (220, 233, 216)
S = 1024


def letter(name):
    im = Image.open(LETTERS + name).convert("RGBA")
    a = im.split()[3].load()
    w, h = im.size
    # Drop the stray reflection pixels under the letter: keep rows that are mostly letter.
    rows = [y for y in range(h) if sum(1 for x in range(0, w, 2) if a[x, y] > 40) > w * 0.12]
    im = im.crop((0, 0, w, rows[-1] + 1))
    return im.crop(im.getbbox())


def pair(gap=10):
    p, c = letter("l0.webp"), letter("l5.webp")
    out = Image.new("RGBA", (p.width + c.width + gap, max(p.height, c.height)), (0, 0, 0, 0))
    out.alpha_composite(p, (0, out.height - p.height))
    out.alpha_composite(c, (p.width + gap, out.height - c.height))
    return out


def fit(im, w, h):
    s = min(w / im.width, h / im.height)
    return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)


def compose(scale, cy, ground=True, shadow=True):
    bg = Image.new("RGBA", (S, S), PAPER + (255,))
    if ground:
        ImageDraw.Draw(bg).rectangle([0, int(S * 0.74), S, S], fill=LEAF + (255,))
    art = fit(pair(), S * scale, S * scale * 0.84)
    x, y = (S - art.width) // 2, int(S * cy - art.height / 2)
    if shadow:
        sh = Image.new("RGBA", art.size, (0, 0, 0, 0))
        sh.putalpha(art.split()[3].point(lambda p: 55 if p > 0 else 0))
        bg.alpha_composite(sh.filter(ImageFilter.GaussianBlur(18)), (x, y + 20))
    bg.alpha_composite(art, (x, y))
    return bg


def rounded(im, size, radius=0.2):
    im = im.resize((size, size), Image.LANCZOS)
    mask = Image.new("L", (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=int(size * 4 * radius), fill=255)
    im.putalpha(mask.resize((size, size), Image.LANCZOS))
    return im


icon = compose(0.84, 0.49)                       # full-bleed app icon; the OS rounds the corners
maskable = compose(0.62, 0.5)                     # letters inside the 80% safe zone
tab = compose(0.96, 0.5, ground=False, shadow=False)  # favicons: letters as large as possible

icon.convert("RGB").resize((180, 180), Image.LANCZOS).save("public/apple-touch-icon.png")
for size in (192, 512):
    icon.convert("RGB").resize((size, size), Image.LANCZOS).save(f"public/pwa-{size}x{size}.png")
maskable.convert("RGB").resize((512, 512), Image.LANCZOS).save("public/pwa-maskable-512x512.png")
import shutil, os
os.makedirs("public/icons", exist_ok=True)
for a, b in [("pwa-192x192", "pc-blocks-192"), ("pwa-512x512", "pc-blocks-512"), ("pwa-maskable-512x512", "pc-blocks-maskable-512"), ("apple-touch-icon", "pc-blocks-180")]:
    shutil.copy(f"public/{a}.png", f"public/icons/{b}.png")  # versioned names so installed apps pick up the new icon
rounded(tab, 32).save("public/favicon-32.png")
rounded(tab, 64).save("public/favicon.png")
rounded(tab, 256).save("public/favicon.ico", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print("icons written")
