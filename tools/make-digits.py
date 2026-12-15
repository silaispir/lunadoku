"""Builds the game's own pixel digits: fonts/lunadoku-digits-400.woff2 and -700.woff2.

Pixelify Sans rounds the corners of its digits, so at phone sizes 5 reads like S and 3 like 8.
These digits keep square corners and open shapes (a flat-topped 3, a square 5) and are used
only for 0-9 (unicode-range in styles.css), so every number in the game gets them.

Usage: python tools/make-digits.py   (needs fonttools and brotli)
"""
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

DIGITS = {
    "0": [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
    "1": ["..#..", ".##..", "#.#..", "..#..", "..#..", "..#..", "#####"],
    "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
    "3": ["#####", "...#.", "..#..", "...#.", "....#", "#...#", ".###."],
    "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
    "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
    "6": ["..##.", ".#...", "#....", "####.", "#...#", "#...#", ".###."],
    "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
    "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
    "9": [".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."],
}
NAMES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]
UNIT_Y = 92  # 7 rows = 644 units, the height of Pixelify Sans' own digits
# weight: (advance, pixel width); the bold digits get 2-pixel-wide upright strokes
WEIGHTS = {400: (586, 92), 700: (603, 80)}


def bold(rows):
    """Doubles every upright stroke: each pixel also fills the one to its right."""
    out = []
    for r in rows:
        r = r + "."
        out.append("".join("#" if r[i] == "#" or (i > 0 and r[i - 1] == "#") else "." for i in range(len(r))))
    return out


def outline(rows, ux, uy, left):
    """The merged outline of the filled pixels, as closed clockwise contours (holes come out reversed)."""
    h = len(rows)
    edges = {}
    for r, row in enumerate(rows):
        for c, ch in enumerate(row):
            if ch != "#":
                continue
            x0, x1 = c, c + 1
            y0, y1 = h - 1 - r, h - r  # font y grows upwards
            # clockwise in y-up coordinates: up the left side, along the top, down the right, back along the bottom
            for a, b in (((x0, y0), (x0, y1)), ((x0, y1), (x1, y1)), ((x1, y1), (x1, y0)), ((x1, y0), (x0, y0))):
                if (b, a) in edges:
                    del edges[(b, a)]  # shared with a neighbour: inside the shape
                else:
                    edges[(a, b)] = True
    nxt = {}
    for a, b in edges:
        nxt.setdefault(a, []).append(b)
    contours = []
    while nxt:
        start = next(iter(nxt))
        loop, p = [start], start
        while True:
            q = nxt[p].pop()
            if not nxt[p]:
                del nxt[p]
            if q == start:
                break
            loop.append(q)
            p = q
        # drop points in the middle of straight runs
        pts = [pt for i, pt in enumerate(loop)
               if not ((loop[i - 1][0] == pt[0] == loop[(i + 1) % len(loop)][0]) or
                       (loop[i - 1][1] == pt[1] == loop[(i + 1) % len(loop)][1]))]
        contours.append([(left + x * ux, y * uy) for x, y in pts])
    return contours


def build(weight):
    adv, ux = WEIGHTS[weight]
    fb = FontBuilder(1000, isTTF=True)
    order = [".notdef", "space"] + NAMES
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap({0x20: "space", **{0x30 + i: n for i, n in enumerate(NAMES)}})
    glyphs, metrics = {}, {}
    empty = TTGlyphPen(None)
    glyphs[".notdef"] = glyphs["space"] = empty.glyph()
    metrics[".notdef"] = metrics["space"] = (adv, 0)
    for d, name in zip("0123456789", NAMES):
        rows = bold(DIGITS[d]) if weight == 700 else DIGITS[d]
        width = len(rows[0]) * ux
        left = round((adv - width) / 2)
        pen = TTGlyphPen(None)
        for contour in outline(rows, ux, UNIT_Y, left):
            pen.moveTo(contour[0])
            for pt in contour[1:]:
                pen.lineTo(pt)
            pen.closePath()
        glyphs[name] = pen.glyph()
        metrics[name] = (adv, left)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(metrics)
    # same vertical metrics as Pixelify Sans, so lines keep their height
    fb.setupHorizontalHeader(ascent=920, descent=-280)
    fb.setupOS2(sTypoAscender=920, sTypoDescender=-280, sTypoLineGap=0, usWinAscent=922, usWinDescent=289,
                sCapHeight=700, sxHeight=450, usWeightClass=weight, achVendID="LUNA")
    style = "Bold" if weight == 700 else "Regular"
    fb.setupNameTable({"familyName": "Lunadoku Digits", "styleName": style, "uniqueFontIdentifier": f"LunadokuDigits-{style}",
                       "fullName": f"Lunadoku Digits {style}", "psName": f"LunadokuDigits-{style}", "version": "Version 1.0"})
    fb.setupPost()
    fb.font.flavor = "woff2"
    out = Path(__file__).resolve().parent.parent / "fonts" / f"lunadoku-digits-{weight}.woff2"
    fb.save(str(out))
    return out


if __name__ == "__main__":
    for w in WEIGHTS:
        print("wrote", build(w))
