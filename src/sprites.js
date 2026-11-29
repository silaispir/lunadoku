// Pixel-art sprites, drawn from shape formulas onto a small grid and auto-outlined.
// Every sprite is a {w, h, px} where px[y*w+x] is a palette key or null.

export const PAL = {
  o: "#5c409e", // outline
  w: "#ffffff",
  c: "#fff4dc", // cream
  p: "#ff9cc8", // pink
  P: "#e86fa8", // deep pink
  l: "#cdb0ff", // lilac
  L: "#9a7ae0",
  y: "#ffe08a",
  Y: "#f2b84b",
  b: "#9fd8ff",
  B: "#6cb2e8",
  g: "#9be3b4",
  G: "#5fbf86",
  r: "#ff6f8e",
  k: "#c98a6b",
  K: "#9a6248",
};

const inCircle = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const inEllipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

function inPolygon(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function starPts(cx, cy, R, r, n = 5) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const rad = i % 2 ? r : R;
    pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
  }
  return pts;
}

/** Rasterise fn(x, y) -> palette key|null at pixel centres, then outline and shade. */
export function make(w, h, fn, { outline = true, shine = true } = {}) {
  const px = new Array(w * h).fill(null);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[y * w + x] = fn(x + 0.5, y + 0.5) || null;
  if (outline) {
    const filled = px.slice();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (filled[y * w + x]) continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
          const nx = x + dx, ny = y + dy;
          return nx >= 0 && ny >= 0 && nx < w && ny < h && filled[ny * w + nx] && filled[ny * w + nx] !== "o";
        });
        if (near) px[y * w + x] = "o";
      }
  }
  if (shine) {
    // one white highlight pixel inside the top-left of the shape
    const solid = (x, y) => x < w && y < h && px[y * w + x] && px[y * w + x] !== "o";
    outer: for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (solid(x, y) && solid(x + 1, y) && solid(x, y + 1) && solid(x + 1, y + 1) && solid(x + 2, y + 1)) {
          px[(y + 1) * w + x + 1] = "w";
          break outer;
        }
  }
  return { w, h, px };
}

// --- the nine board symbols (12x12)
const S = 12;
export const SYMBOLS = [
  // 1 moon
  make(S, S, (x, y) => (inCircle(x, y, 6, 6, 4.8) && !inCircle(x, y, 8.2, 4.6, 3.6) ? "y" : null)),
  // 2 star
  make(S, S, (x, y) => (inPolygon(x, y, starPts(6, 6.5, 5.6, 2.5)) ? "y" : null)),
  // 3 heart
  make(S, S, (x, y) =>
    inCircle(x, y, 3.6, 4.4, 2.3) || inCircle(x, y, 8.4, 4.4, 2.3) || inPolygon(x, y, [[1.3, 5], [10.7, 5], [6, 10.8]])
      ? "p" : null),
  // 4 cloud
  make(S, S, (x, y) =>
    inCircle(x, y, 4, 7, 2.6) || inCircle(x, y, 6.6, 5.4, 3) || inCircle(x, y, 9, 7.2, 2.2) ||
    (y > 6.5 && y < 9.4 && x > 2 && x < 10.5) ? "b" : null),
  // 5 flower
  make(S, S, (x, y) => {
    if (inCircle(x, y, 6, 6, 1.7)) return "y";
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
      if (inCircle(x, y, 6 + 3.1 * Math.cos(a), 6 + 3.1 * Math.sin(a), 1.75)) return "P";
    }
    return null;
  }),
  // 6 planet with a ring
  make(S, S, (x, y) => {
    const ring = inEllipse(x, y, 6, 6.6, 5.6, 1.5) && !inEllipse(x, y, 6, 6.6, 4.2, 0.7);
    if (ring && (y > 6.3 || !inCircle(x, y, 6, 6, 3.4))) return "Y";
    return inCircle(x, y, 6, 6, 3.4) ? "l" : null;
  }),
  // 7 gem
  make(S, S, (x, y) => {
    if (!inPolygon(x, y, [[3, 3], [9, 3], [11, 5.5], [6, 11], [1, 5.5]])) return null;
    return y < 5.5 ? "b" : x < 6 ? "B" : "b";
  }),
  // 8 mushroom
  make(S, S, (x, y) => {
    if (y < 7 && inEllipse(x, y, 6, 7, 5, 4.6)) return inCircle(x, y, 4, 4.6, 1) || inCircle(x, y, 8, 5.2, 0.9) ? "w" : "r";
    if (y >= 7 && y < 10.6 && x > 4.2 && x < 7.8) return "c";
    return null;
  }),
  // 9 bow
  make(S, S, (x, y) => {
    if (inCircle(x, y, 6, 6, 1.3)) return "P";
    if (inPolygon(x, y, [[6, 6], [1.2, 2.6], [1.2, 9.4]]) || inPolygon(x, y, [[6, 6], [10.8, 2.6], [10.8, 9.4]])) return "p";
    return null;
  }),
];
export const COIN = make(10, 10, (x, y) =>
  inCircle(x, y, 5, 5, 4) ? (inPolygon(x, y, starPts(5, 5.3, 2.4, 1)) ? "Y" : "y") : null);

export const SYMBOL_NAMES =["Ay", "Yıldız", "Kalp", "Bulut", "Çiçek", "Gezegen", "Elmas", "Mantar", "Kurdele"];

// --- collectible stickers (16x16), keyed like levels.STICKERS
const T = 16;
const face = (x, y, cx, cy) => {
  if (inCircle(x, y, cx - 2.2, cy, 0.7) || inCircle(x, y, cx + 2.2, cy, 0.7)) return "o";
  if (inEllipse(x, y, cx - 3.4, cy + 1.6, 1, 0.6) || inEllipse(x, y, cx + 3.4, cy + 1.6, 1, 0.6)) return "p";
  return null;
};
export const STICKER_SPRITES = {
  bunny: make(T, T, (x, y) => {
    if (inEllipse(x, y, 5.5, 4.5, 1.6, 4) || inEllipse(x, y, 10.5, 4.5, 1.6, 4))
      return inEllipse(x, y, 5.5, 4.8, 0.7, 2.8) || inEllipse(x, y, 10.5, 4.8, 0.7, 2.8) ? "p" : "w";
    if (inEllipse(x, y, 8, 10.5, 5.6, 4.4)) return face(x, y, 8, 10) || "w";
    return null;
  }),
  strawberry: make(T, T, (x, y) => {
    if (y < 5.5 && (inPolygon(x, y, starPts(8, 4.2, 4, 1.6, 5)))) return "G";
    if (inPolygon(x, y, [[2.5, 6], [13.5, 6], [12, 10], [8, 14.5], [4, 10]]) || inCircle(x, y, 5, 7, 2.6) || inCircle(x, y, 11, 7, 2.6))
      return [[6, 8], [10, 8], [8, 10.5], [5.5, 11], [10.5, 11], [8, 7]].some(([a, b]) => inCircle(x, y, a, b, 0.55)) ? "y" : "r";
    return null;
  }),
  cupcake: make(T, T, (x, y) => {
    if (inCircle(x, y, 8, 2.6, 1.4)) return "r";
    if (y < 8.5 && (inCircle(x, y, 5, 7, 2.6) || inCircle(x, y, 8, 5.5, 3) || inCircle(x, y, 11, 7, 2.6))) return "p";
    if (inPolygon(x, y, [[2.6, 8.5], [13.4, 8.5], [11.6, 14.5], [4.4, 14.5]])) return Math.floor(x) % 3 === 0 ? "L" : "l";
    return null;
  }),
  mushroom: make(T, T, (x, y) => {
    if (y < 9 && inEllipse(x, y, 8, 9, 7, 6.6))
      return [[5, 5], [10.5, 4.5], [8, 7.6], [12.4, 7.6], [3.4, 7.8]].some(([a, b]) => inCircle(x, y, a, b, 1.1)) ? "w" : "P";
    if (y >= 9 && y < 15 && inEllipse(x, y, 8, 11.5, 3, 3.6)) return face(x, y, 8, 11) || "c";
    return null;
  }),
  rainbow: make(T, T, (x, y) => {
    if (y > 11.5) return inCircle(x, y, 3, 12.4, 2.2) || inCircle(x, y, 13, 12.4, 2.2) ? "w" : null;
    const d = Math.hypot(x - 8, y - 12);
    return d < 3 ? null : d < 4.4 ? "l" : d < 5.6 ? "b" : d < 6.8 ? "y" : d < 8 ? "p" : null;
  }),
  crystal: make(T, T, (x, y) => {
    if (inCircle(x, y, 8, 6.8, 5.4)) return inCircle(x, y, 6, 5, 1.4) ? "w" : inPolygon(x, y, starPts(9.4, 7.6, 2, 0.8, 4)) ? "y" : "l";
    if (inPolygon(x, y, [[3.5, 12], [12.5, 12], [13.5, 15], [2.5, 15]])) return "P";
    return null;
  }),
  bow: make(T, T, (x, y) => {
    if (inEllipse(x, y, 8, 7, 1.8, 2)) return "P";
    if (inPolygon(x, y, [[8, 7], [1.5, 2.5], [1.5, 11.5]]) || inPolygon(x, y, [[8, 7], [14.5, 2.5], [14.5, 11.5]])) return "p";
    if (inPolygon(x, y, [[7, 8], [5, 14.5], [6.8, 14]]) || inPolygon(x, y, [[9, 8], [11, 14.5], [9.2, 14]])) return "P";
    return null;
  }),
  teacup: make(T, T, (x, y) => {
    if (y > 4 && y < 6.5 && (Math.round(x) === 7 || Math.round(x) === 9) && Math.sin(y * 2) > 0) return "l";
    if (inEllipse(x, y, 13, 10, 2.2, 2) && !inEllipse(x, y, 13, 10, 1, 0.9)) return "w";
    if (y > 7.5 && inEllipse(x, y, 7.5, 7.5, 6, 6.4)) return inCircle(x, y, 7.5, 11, 1.4) ? "p" : "w";
    if (inEllipse(x, y, 7.5, 14.6, 6.4, 1)) return "l";
    return null;
  }),
  cloudpal: make(T, T, (x, y) => {
    const on = inCircle(x, y, 5, 9.5, 3.6) || inCircle(x, y, 9, 7.2, 4.2) || inCircle(x, y, 12.4, 10, 3) ||
      (y > 9 && y < 13.4 && x > 2 && x < 14.8);
    return on ? face(x, y, 8.6, 9.8) || "w" : null;
  }),
  moonbunny: make(T, T, (x, y) => {
    if (inEllipse(x, y, 11.4, 4.4, 1, 2.8) || inEllipse(x, y, 13.8, 4.6, 1, 2.8)) return "w";
    if (inCircle(x, y, 12.6, 9, 2.8)) return inCircle(x, y, 11.6, 8.6, 0.6) ? "o" : inCircle(x, y, 11.4, 10, 0.6) ? "p" : "w";
    if (inCircle(x, y, 7, 9, 6.4) && !inCircle(x, y, 10.6, 7, 5.2)) return "y";
    return null;
  }),
};

/** Render to a data URL at `scale` pixels per sprite pixel (browser only). */
export function toDataURL(sprite, scale = 4, palette = PAL) {
  const cv = document.createElement("canvas");
  cv.width = sprite.w * scale;
  cv.height = sprite.h * scale;
  const ctx = cv.getContext("2d");
  sprite.px.forEach((k, i) => {
    if (!k) return;
    ctx.fillStyle = palette[k];
    ctx.fillRect((i % sprite.w) * scale, Math.floor(i / sprite.w) * scale, scale, scale);
  });
  return cv.toDataURL();
}

// --- hand-drawn 16x16 pieces for Ay Bölgeleri (rows of palette keys, "." = empty)
export function fromRows(rows) {
  const h = rows.length, w = rows[0].length;
  if (rows.some((r) => r.length !== w)) throw new Error("ragged sprite");
  return { w, h, px: rows.join("").split("").map((k) => (k === "." ? null : k)) };
}

const BUNNY = fromRows([
  "...oooo..oooo...",
  "...owwo..owwo...",
  "...owpo..owpo...",
  "...owpo..owpo...",
  "...owpo..owpo...",
  "...owwo..owwo...",
  "..oowwoooowwoo..",
  ".owwwwwwwwwwwwo.",
  "owwwwwwwwwwwwwwo",
  "owwowwwwwwwwowwo",
  "owwowwwwwwwwowwo",
  "owpwwwwoowwwwpwo",
  "owwwwwwwwwwwwwwo",
  ".owwwwwwwwwwwwo.",
  "..oowwwwwwwwoo..",
  "....oooooooo....",
]);

const STAR = fromRows([
  ".......oo.......",
  "......oyyo......",
  "......owyo......",
  ".....oyyyyo.....",
  "oooooyyyyyyooooo",
  "oyyyyyyyyyyyyyyo",
  ".oyyyyyyyyyyyYo.",
  "..oyyyyyyyyyYo..",
  "...oyyyyyyyYo...",
  "...oyyyyyyyYo...",
  "..oyyyyyyyyyYo..",
  "..oyyyyooyyyYo..",
  ".oyyyyo..oyyyYo.",
  ".oyyyo....oyyYo.",
  "oyyoo......ooYYo",
  "ooo..........ooo",
]);

const HEART = fromRows([
  "................",
  "..oooo....oooo..",
  ".oppppo..oppppo.",
  "opwppppoopppppPo",
  "opwpppppppppppPo",
  "oppppppppppppPPo",
  "oppppppppppppPPo",
  ".oppppppppppPPo.",
  "..oppppppppPPo..",
  "...oppppppPPo...",
  "....oppppPPo....",
  ".....oppPPo.....",
  "......oPPo......",
  ".......oo.......",
  "................",
  "................",
]);

/** Pieces the player can put on the board; some are bought with coins. */
export const PIECES = [
  { id: "bunny", name: "Ay Tavşanı", price: 0, sprite: BUNNY },
  { id: "star", name: "Yıldız", price: 0, sprite: STAR },
  { id: "heart", name: "Kalp", price: 25, sprite: HEART },
  { id: "strawberry", name: "Çilek", price: 40, sprite: STICKER_SPRITES.strawberry },
  { id: "cupcake", name: "Kek", price: 60, sprite: STICKER_SPRITES.cupcake },
  { id: "mushroom", name: "Mantar", price: 80, sprite: STICKER_SPRITES.mushroom },
  { id: "cloudpal", name: "Bulut Dostu", price: 100, sprite: STICKER_SPRITES.cloudpal },
  { id: "crystal", name: "Kristal Küre", price: 150, sprite: STICKER_SPRITES.crystal },
  { id: "rainbow", name: "Gökkuşağı", price: 200, sprite: STICKER_SPRITES.rainbow },
];
