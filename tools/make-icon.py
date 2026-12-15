"""Draws the Lunadoku app icons from the same 32x32 hero sprite the home screen shows.

Run with: python tools/make-icon.py   (needs Pillow and Node)
Writes icons/icon-192.png, icons/icon-512.png, icons/apple-touch-icon.png, icons/favicon-32.png and
icons/play-store-512.png. The art stays inside the middle 80% so it also works as a maskable icon.
"""
import json
import subprocess
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
JS = """
const m = await import(new URL('src/sprites.js', 'file:///' + process.argv[1].replace(/\\\\/g, '/') + '/').href);
process.stdout.write(JSON.stringify({ pal: m.PAL, hero: m.HERO }));
"""
data = json.loads(subprocess.run(["node", "--input-type=module", "-e", JS, str(ROOT)],
                                 capture_output=True, text=True, check=True, encoding="utf-8").stdout)
pal, hero = data["pal"], data["hero"]
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def art(scale):
    img = Image.new("RGBA", (hero["w"] * scale, hero["h"] * scale), (0, 0, 0, 0))
    for i, k in enumerate(hero["px"]):
        if k:
            x, y = i % hero["w"], i // hero["w"]
            img.paste(rgb(pal[k]) + (255,), (x * scale, y * scale, (x + 1) * scale, (y + 1) * scale))
    return img


def background(size):
    # soft pink-to-lilac sky, like the game
    top, bottom = (255, 198, 224), (233, 214, 255)
    bg = Image.new("RGBA", (size, size))
    for y in range(size):
        t = y / max(1, size - 1)
        bg.paste(tuple(round(a + (b - a) * t) for a, b in zip(top, bottom)) + (255,), (0, y, size, y + 1))
    return bg


def icon(size, scale, path, bg=True):
    out = background(size) if bg else Image.new("RGBA", (size, size), (0, 0, 0, 0))
    a = art(scale)
    out.alpha_composite(a, ((size - a.width) // 2, (size - a.height) // 2))
    out.save(ROOT / "icons" / path)


icon(512, 12, "icon-512.png")
icon(512, 12, "play-store-512.png")
icon(192, 4, "icon-192.png")
icon(180, 4, "apple-touch-icon.png")
icon(32, 1, "favicon-32.png", bg=False)
print("icons written")
