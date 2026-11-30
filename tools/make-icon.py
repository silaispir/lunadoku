"""Draws the Lunadoku app icon as 32x32 pixel art and saves it at whole-number scales.

Run with: python tools/make-icon.py   (needs Pillow)
Writes icons/icon-192.png, icons/icon-512.png, icons/apple-touch-icon.png and icons/favicon-32.png.
The art stays inside the middle 80% so it also works as a maskable (rounded) icon.
"""
from math import hypot
from pathlib import Path
from PIL import Image

N = 32
C = {
    "o": (92, 64, 158), "w": (255, 255, 255), "y": (255, 224, 138), "Y": (242, 184, 75),
    "p": (255, 156, 200), "P": (232, 111, 168), "l": (205, 176, 255), "c": (255, 244, 220),
}

px = [[None] * N for _ in range(N)]


def inside(x, y, cx, cy, r):
    return hypot(x + 0.5 - cx, y + 0.5 - cy) <= r


# --- crescent moon
for y in range(N):
    for x in range(N):
        if inside(x, y, 14.5, 16.5, 10.2) and not inside(x, y, 20.2, 12.4, 8.6):
            shade = (x + 0.5 - 14.5) + (y + 0.5 - 16.5) > 7
            px[y][x] = "Y" if shade else "y"
# craters
for (cx, cy, r) in [(8.4, 18, 1.6), (12.4, 23.6, 1.3)]:
    for y in range(N):
        for x in range(N):
            if px[y][x] == "y" and inside(x, y, cx, cy, r):
                px[y][x] = "Y"

# --- bunny resting in the moon's curve (hand-placed rows, '.' = leave as is)
BUNNY = [
    "..owo.owo..",
    "..opo.opo..",
    "..opo.opo..",
    "..owo.owo..",
    ".owwwwwwwo.",
    "owwwwwwwwwo",
    "owwowwwowwo",
    "opwwwowwwpo",
    "owwwwwwwwwo",
    ".owwwwwwwo.",
    "..ooooooo..",
]
ox, oy = 15, 10
for j, row in enumerate(BUNNY):
    for i, k in enumerate(row):
        if k != ".":
            px[oy + j][ox + i] = k

# --- outline everything drawn so far (4-neighbour), like the in-game sprites
filled = [r[:] for r in px]
for y in range(N):
    for x in range(N):
        if filled[y][x]:
            continue
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < N and 0 <= ny < N and filled[ny][nx] and filled[ny][nx] != "o":
                px[y][x] = "o"
                break

# moon highlight
for (x, y) in [(7, 11), (6, 12), (6, 13)]:
    if px[y][x] in ("y", "Y"):
        px[y][x] = "w"

# --- sparkles (plus shapes) and tiny stars
for (x, y, big) in [(25, 6, True), (6, 6, False), (27, 22, False), (22, 27, True)]:
    pts = [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)] + ([(2, 0), (-2, 0), (0, 2), (0, -2)] if big else [])
    for dx, dy in pts:
        if px[y + dy][x + dx] is None:
            px[y + dy][x + dx] = "w" if (dx, dy) == (0, 0) or not big else "c"


def background(x, y):
    # eight flat bands from night lilac at the top to dawn pink at the bottom
    t = min(7, y // 4) / 7
    top, bottom = (126, 94, 200), (255, 196, 222)
    return tuple(round(a + (b - a) * t) for a, b in zip(top, bottom))


img = Image.new("RGB", (N, N))
for y in range(N):
    for x in range(N):
        k = px[y][x]
        img.putpixel((x, y), C[k] if k else background(x, y))

out = Path(__file__).resolve().parent.parent / "icons"
for size, name in [(512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png"), (32, "favicon-32.png")]:
    # nearest-neighbour keeps every pixel square; 192 and 180 are not multiples of 32, so draw at the
    # nearest larger multiple first and then shrink with nearest too (only edge rows repeat)
    big = img.resize((N * -(-size // N), N * -(-size // N)), Image.NEAREST)
    big.resize((size, size), Image.NEAREST).save(out / name)
print("icons written to", out)
