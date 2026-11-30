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

const CAT = fromRows([
  "................",
  ".oo..........oo.",
  ".opo........opo.",
  ".oppo......oppo.",
  ".ollloooooolllo.",
  "olwllllllllllllo",
  "ollllllllllllllo",
  "olloolllllloollo",
  "olloolllllloollo",
  "ollllllllllllllo",
  "opllllloolllllpo",
  "olllllollolllllo",
  "olllllloollllllo",
  ".ollllllllllllo.",
  "..oolllllllloo..",
  "....oooooooo....",
]);

const line = (x, y, x1, y1, x2, y2, w = 0.7) => {
  const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - x1 - t * dx, y - y1 - t * dy) <= w;
};
const M = 16;
const MOON = make(M, M, (x, y) => {
  if (!inCircle(x, y, 7.6, 8.4, 6.6) || inCircle(x, y, 11.2, 5.8, 5.4)) return null;
  return inCircle(x, y, 4, 12, 1) || inCircle(x, y, 3.2, 7.6, 0.8) ? "Y" : x + y > 14.5 ? "Y" : "y";
});
const CHERRY = make(M, M, (x, y) => {
  if (inCircle(x, y, 4.6, 11.4, 3) || inCircle(x, y, 11.2, 11, 3)) return inCircle(x, y, 3.8, 10.4, 0.8) || inCircle(x, y, 10.4, 10, 0.8) ? "w" : "r";
  if (inEllipse(x, y, 11.4, 2.8, 2.6, 1.3)) return "g";
  if (line(x, y, 4.8, 8.6, 9.6, 2.4) || line(x, y, 11, 8.2, 9.6, 2.4)) return "G";
  return null;
});
const TULIP = make(M, M, (x, y) => {
  if (y < 8.5 && inPolygon(x, y, [[3, 2], [5.5, 4.5], [8, 1.5], [10.5, 4.5], [13, 2], [12.6, 6], [11, 8.5], [5, 8.5], [3.4, 6]]))
    return x > 9.5 ? "P" : "p";
  if (y >= 8.5 && x > 7.2 && x < 8.8 && y < 15) return "G";
  if (inEllipse(x, y, 5, 12, 2.6, 1.2) || inEllipse(x, y, 11, 11.6, 2.6, 1.2)) return "g";
  return null;
});
const SUN = make(M, M, (x, y) => {
  if (inCircle(x, y, 8, 8, 4.2)) {
    if ((y > 7 && y < 8 && (Math.floor(x) === 6 || Math.floor(x) === 9))) return "o";
    if (y > 9 && y < 10 && (Math.floor(x) === 5 || Math.floor(x) === 10)) return "p";
    return inCircle(x, y, 6.2, 5.6, 0.8) ? "w" : "y";
  }
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    if (inCircle(x, y, 8 + 6.2 * Math.cos(a), 8 + 6.2 * Math.sin(a), 1.25)) return "Y";
  }
  return null;
}, { shine: false });
const PLANET = make(M, M, (x, y) => {
  const ring = inEllipse(x, y, 8, 9, 7.6, 2) && !inEllipse(x, y, 8, 9, 5.8, 1);
  if (ring && (y > 8.6 || !inCircle(x, y, 8, 8, 4.8))) return "Y";
  if (inCircle(x, y, 8, 8, 4.8)) return y < 6 ? "l" : y < 8.6 ? "L" : "l";
  if (inCircle(x, y, 14, 2.4, 0.9)) return "y";
  return null;
});
const GHOST = make(M, M, (x, y) => {
  const body = (y < 7.5 && inCircle(x, y, 8, 7.5, 6)) || (y >= 7.5 && x > 2 && x < 14 && y < 13 + Math.sin(x * 1.6) * 1.2);
  if (!body) return null;
  if (inEllipse(x, y, 5.8, 7.2, 0.8, 1.2) || inEllipse(x, y, 10.2, 7.2, 0.8, 1.2)) return "o";
  if (inEllipse(x, y, 4.4, 9.4, 1, 0.6) || inEllipse(x, y, 11.6, 9.4, 1, 0.6)) return "p";
  if (inEllipse(x, y, 8, 10, 0.8, 0.6)) return "o";
  return x > 11.5 ? "l" : "w";
});
const CROWN = make(M, M, (x, y) => {
  if (inPolygon(x, y, [[1.5, 13.5], [1.5, 4], [5, 8], [8, 2.5], [11, 8], [14.5, 4], [14.5, 13.5]])) {
    if (inCircle(x, y, 8, 10.6, 1.4)) return "r";
    if (inCircle(x, y, 4.2, 11, 0.9) || inCircle(x, y, 11.8, 11, 0.9)) return "b";
    return y > 12.5 ? "Y" : "y";
  }
  return null;
});
const GEM = make(M, M, (x, y) => {
  if (!inPolygon(x, y, [[4, 3], [12, 3], [15, 6.5], [8, 14.5], [1, 6.5]])) return null;
  if (y < 6.5) return x < 6 || x > 10 ? "b" : "w";
  return x < 8 ? "B" : "b";
});
const CLOVER = make(M, M, (x, y) => {
  // three heart-shaped leaves around a stem
  const heartLeaf = (cx, cy) => inCircle(x, y, cx - 1.2, cy - 0.6, 1.6) || inCircle(x, y, cx + 1.2, cy - 0.6, 1.6) ||
    inPolygon(x, y, [[cx - 2.7, cy - 0.2], [cx + 2.7, cy - 0.2], [cx, cy + 2.6]]);
  if (heartLeaf(8, 3.4)) return inCircle(x, y, 6.4, 2.4, 0.7) ? "w" : "g";
  if (heartLeaf(3.6, 8.2) || heartLeaf(12.4, 8.2)) return x > 10 ? "G" : "g";
  if (line(x, y, 8, 7.5, 10.5, 14.5, 0.6)) return "G";
  return null;
});

/**
 * Pieces the player can put on the board. Free ones are owned from the start, `unlock` ones
 * open after that many cleared levels (both modes), and the rest are bought with coins.
 */
export const PIECES = [
  { id: "bunny", name: "Ay Tavşanı", price: 0, sprite: BUNNY },
  { id: "star", name: "Yıldız", price: 0, sprite: STAR },
  { id: "moon", name: "Hilal", price: 0, unlock: 3, sprite: MOON },
  { id: "cat", name: "Lila Kedi", price: 0, unlock: 8, sprite: CAT },
  { id: "sun", name: "Güneş", price: 0, unlock: 15, sprite: SUN },
  { id: "planet", name: "Gezegen", price: 0, unlock: 25, sprite: PLANET },
  { id: "bow", name: "Kurdele", price: 0, unlock: 35, sprite: STICKER_SPRITES.bow },
  { id: "crown", name: "Taç", price: 0, unlock: 50, sprite: CROWN },
  { id: "moonbunny", name: "Ay Prensesi", price: 0, unlock: 80, sprite: STICKER_SPRITES.moonbunny },
  { id: "heart", name: "Kalp", price: 25, sprite: HEART },
  { id: "clover", name: "Yonca", price: 35, sprite: CLOVER },
  { id: "strawberry", name: "Çilek", price: 40, sprite: STICKER_SPRITES.strawberry },
  { id: "cherry", name: "Kiraz", price: 50, sprite: CHERRY },
  { id: "cupcake", name: "Kek", price: 60, sprite: STICKER_SPRITES.cupcake },
  { id: "tulip", name: "Lale", price: 70, sprite: TULIP },
  { id: "mushroom", name: "Mantar", price: 80, sprite: STICKER_SPRITES.mushroom },
  { id: "cloudpal", name: "Bulut Dostu", price: 100, sprite: STICKER_SPRITES.cloudpal },
  { id: "ghost", name: "Hayaletçik", price: 120, sprite: GHOST },
  { id: "teacup", name: "Çay Fincanı", price: 130, sprite: STICKER_SPRITES.teacup },
  { id: "crystal", name: "Kristal Küre", price: 150, sprite: STICKER_SPRITES.crystal },
  { id: "gem", name: "Elmas", price: 180, sprite: GEM },
  { id: "rainbow", name: "Gökkuşağı", price: 200, sprite: STICKER_SPRITES.rainbow },
];
