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
  n: "#3f3866", // night navy
  a: "#ffb46b", // apricot
  A: "#ef8c45",
  t: "#8fe3d6", // teal
  T: "#4fbfae",
  // colour themes of the bot's pieces: light, mid, dark (see BOT_THEMES)
  1: "#fff2c2", 2: "#ffd05c", 3: "#e09a2e",
  4: "#e3fff4", 5: "#9fe8cf", 6: "#4fbfa0",
  7: "#fff0f7", 8: "#ffb3d6", 9: "#ef7fb3",
  d: "#f3ecff", e: "#cdb6ff", f: "#9a7ae0",
  h: "#effaff", i: "#a9dcff", j: "#66aee6",
  m: "#fff1ea", q: "#ffb3a0", s: "#f08070",
  u: "#fbffe0", v: "#e6f07a", x: "#b5c23d",
  z: "#fff4ea", D: "#ffcf9e", E: "#f0a060",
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

// --- the twelve board symbols (12x12); 10x10 and 12x12 sudoku use the last three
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
  // 10 strawberry
  make(S, S, (x, y) => {
    if (y < 4 && (inEllipse(x, y, 4.4, 3, 2.2, 1) || inEllipse(x, y, 7.6, 3, 2.2, 1) || inCircle(x, y, 6, 2.6, 1.2))) return "G";
    if (inPolygon(x, y, [[1.4, 4.4], [10.6, 4.4], [9.4, 8], [6, 11.2], [2.6, 8]]) || inCircle(x, y, 3.6, 5.6, 2.2) || inCircle(x, y, 8.4, 5.6, 2.2))
      return [[4.4, 6.4], [7.6, 6.4], [6, 8.6], [6, 5.2]].some(([a, b]) => inCircle(x, y, a, b, 0.5)) ? "y" : "r";
    return null;
  }),
  // 11 clover
  make(S, S, (x, y) => {
    if (inCircle(x, y, 6, 3.4, 2.3) || inCircle(x, y, 3.3, 6.4, 2.3) || inCircle(x, y, 8.7, 6.4, 2.3)) return x > 7.5 && y > 5 ? "G" : "g";
    if (y > 6 && y < 11 && Math.abs(x - 6 - (y - 6) * 0.35) < 0.6) return "G";
    return null;
  }),
  // 12 cookie
  make(S, S, (x, y) => {
    if (!inCircle(x, y, 6, 6, 4.9) || (inCircle(x, y, 10.2, 2.4, 2.2))) return null;
    return [[4, 4.4], [7, 5], [4.6, 8], [8, 8.2], [6, 6.6]].some(([a, b]) => inCircle(x, y, a, b, 0.75)) ? "K" : "k";
  }),
];
export const COIN = make(10, 10, (x, y) =>
  inCircle(x, y, 5, 5, 4) ? (inPolygon(x, y, starPts(5, 5.3, 2.4, 1)) ? "Y" : "y") : null);

export const SYMBOL_NAMES = ["Ay", "Yıldız", "Kalp", "Bulut", "Çiçek", "Gezegen", "Elmas", "Mantar", "Kurdele", "Çilek", "Yonca", "Kurabiye"];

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

/** Paint every filled pixel of `top` over `base` (both the same size); outlines come with the layer. */
export function layer(base, ...tops) {
  const px = base.px.slice();
  for (const top of tops) top.px.forEach((k, i) => k && (px[i] = k));
  return { w: base.w, h: base.h, px };
}

// --- home screen hero (32x32): a sleepy crescent moon cradling a moon bunny that hugs a star.
// Moon and bunny are drawn as separate layers, so each keeps its own outline where they meet.
const H = 32;
const HERO_MOON = make(H, H, (x, y) => {
  if (!inCircle(x, y, 14, 17.5, 12.6) || inCircle(x, y, 20.5, 12.5, 10.6)) return null;
  // sleepy face on the thick part of the crescent
  if (y > 15 && y < 16 && x > 4 && x < 7.4) return "o";
  if (inEllipse(x, y, 6.6, 18.4, 1.4, 0.7)) return "p";
  // craters and a soft shadow along the outer bottom edge
  if (inCircle(x, y, 9.6, 25.2, 1.6) || inCircle(x, y, 14.6, 27.4, 0.9) || inCircle(x, y, 4.4, 22.4, 0.8)) return "Y";
  return Math.hypot(x - 14, y - 17.5) > 10.6 && y > 18 ? "Y" : "y";
});
const HERO_BUNNY = make(H, H, (x, y) => {
  // ears with pink insides
  for (const ex of [18, 23]) {
    if (inEllipse(x, y, ex, 5.4, 1.7, 4.4)) return inEllipse(x, y, ex, 5.8, 0.6, 3) ? "p" : "w";
  }
  // head
  if (inCircle(x, y, 20.5, 12.6, 4.6)) {
    if ((Math.floor(x) === 18 || Math.floor(x) === 22) && Math.floor(y) === 12) return "o"; // closed eyes
    if (Math.floor(x) === 20 && Math.floor(y) === 14) return "P"; // nose
    if (inEllipse(x, y, 16.9, 14.3, 0.9, 0.6) || inEllipse(x, y, 24.1, 14.3, 0.9, 0.6)) return "p";
    return "w";
  }
  // body sitting in the crescent
  if (inEllipse(x, y, 20.5, 21.4, 6, 5)) return "w";
  return null;
}, { shine: false });
// the star the bunny hugs: hand-placed pixels (a formula star is mush at this size), its own outline
const HERO_STAR_ROWS = [
  "...y...",
  "..yyy..",
  "yyywyyY",
  ".yyyyY.",
  "..yyY..",
  ".yY.YY.",
];
const HERO_STAR = make(H, H, (x, y) => {
  const r = Math.floor(y) - 18, c = Math.floor(x) - 17;
  return r >= 0 && r < HERO_STAR_ROWS.length && c >= 0 && c < 7 && HERO_STAR_ROWS[r][c] !== "." ? HERO_STAR_ROWS[r][c] : null;
}, { shine: false });
const sparkle = (cx, cy, r) => make(H, H, (x, y) =>
  (Math.abs(x - cx) < 0.6 && Math.abs(y - cy) < r) || (Math.abs(y - cy) < 0.6 && Math.abs(x - cx) < r) ? "w" : null,
  { shine: false });
export const HERO = layer(HERO_MOON, HERO_BUNNY, HERO_STAR, sparkle(28.6, 9.6, 2.4), sparkle(4.6, 4.6, 1.6), sparkle(29.4, 27.6, 1.6));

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
/** Fill-only rows ("." is empty), outlined automatically like make(): for pieces drawn pixel by pixel. */
function drawn(rows) {
  if (rows.some((r) => r.length !== rows[0].length)) throw new Error("ragged sprite");
  return make(rows[0].length, rows.length, (x, y) => {
    const k = rows[Math.floor(y)][Math.floor(x)];
    return k === "." ? null : k;
  }, { shine: false });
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

// --- more pieces: gifts that unlock with progress, and a few for the shop
const BUTTERFLY = make(M, M, (x, y) => {
  if (inEllipse(x, y, 8, 9, 0.9, 4.6)) return "L";
  if (line(x, y, 8, 4.6, 5.6, 1.4, 0.45) || line(x, y, 8, 4.6, 10.4, 1.4, 0.45)) return "L";
  for (const s of [-1, 1]) {
    if (inEllipse(x, y, 8 + s * 3.8, 6.4, 3.2, 3.4)) return inCircle(x, y, 8 + s * 4.2, 6, 1.2) ? "y" : "p";
    if (inEllipse(x, y, 8 + s * 3.2, 11.6, 2.4, 2.4)) return inCircle(x, y, 8 + s * 3.4, 11.8, 0.8) ? "w" : "l";
  }
  return null;
});
const GIFT = make(M, M, (x, y) => {
  if (inEllipse(x, y, 5.4, 3.4, 2.4, 1.7) && !inEllipse(x, y, 5.6, 3.5, 1, 0.6)) return "Y";
  if (inEllipse(x, y, 10.6, 3.4, 2.4, 1.7) && !inEllipse(x, y, 10.4, 3.5, 1, 0.6)) return "Y";
  if (inCircle(x, y, 8, 4.4, 1.2)) return "y";
  if (x > 1.5 && x < 14.5 && y > 5.6 && y < 8.4) return x > 6.8 && x < 9.2 ? "y" : "P";
  if (x > 2.5 && x < 13.5 && y >= 8.4 && y < 14.6) return x > 6.8 && x < 9.2 ? "y" : "p";
  return null;
});
const LOLLIPOP = make(M, M, (x, y) => {
  const d = Math.hypot(x - 8, y - 6.4);
  if (d < 5.6) return Math.sin(Math.atan2(y - 6.4, x - 8) * 2 + d * 1.25) > 0 ? "p" : "w";
  if (x > 7.2 && x < 8.8 && y > 11.5 && y < 15.2) return "c";
  return null;
});
const SHOOTING_STAR = make(M, M, (x, y) => {
  if (inPolygon(x, y, starPts(10.2, 6, 5, 2.2))) return "y";
  if (line(x, y, 6.6, 9.6, 1.6, 14.4, 0.7)) return "p";
  if (line(x, y, 5.4, 8.2, 1.4, 11.2, 0.6)) return "l";
  if (line(x, y, 8.2, 11.4, 5.2, 14.6, 0.6)) return "b";
  return null;
});
const ICECREAM = make(M, M, (x, y) => {
  if (inCircle(x, y, 8, 1.9, 1.2)) return "r";
  if (inCircle(x, y, 8, 6.4, 4.4) && y < 9.4) {
    if ([[6, 5], [9.6, 4.6], [10.4, 7.4], [5.6, 7.8], [8, 8]].some(([a, b], k) => inCircle(x, y, a, b, 0.55))) return y < 6 ? "b" : "y";
    return "p";
  }
  if (inPolygon(x, y, [[3.8, 9], [12.2, 9], [8, 15.6]])) return (Math.floor(x + y) % 3 === 0 || Math.floor(x - y + 20) % 3 === 0) ? "K" : "k";
  return null;
});
const TEDDY = make(M, M, (x, y) => {
  if (inCircle(x, y, 3.6, 4.2, 2.4) || inCircle(x, y, 12.4, 4.2, 2.4))
    return inCircle(x, y, 3.6, 4.2, 1.1) || inCircle(x, y, 12.4, 4.2, 1.1) ? "p" : "k";
  if (!inCircle(x, y, 8, 9.2, 6)) return null;
  if (inCircle(x, y, 5.6, 8.2, 0.75) || inCircle(x, y, 10.4, 8.2, 0.75)) return "o";
  if (inEllipse(x, y, 8, 10.6, 1, 0.7)) return "o";
  if (inEllipse(x, y, 8, 11.4, 2.8, 2)) return "c";
  if (inEllipse(x, y, 4.2, 11, 1, 0.6) || inEllipse(x, y, 11.8, 11, 1, 0.6)) return "p";
  return "k";
});
const SNOWFLAKE = make(M, M, (x, y) => {
  if (inCircle(x, y, 8, 8, 1.5)) return "w";
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 2, ex = 8 + 6.4 * Math.cos(a), ey = 8 + 6.4 * Math.sin(a);
    if (line(x, y, 8, 8, ex, ey, 0.6)) return "b";
    const bx = 8 + 4 * Math.cos(a), by = 8 + 4 * Math.sin(a);
    for (const s of [-1, 1])
      if (line(x, y, bx, by, bx + 2.2 * Math.cos(a + s * 0.9), by + 2.2 * Math.sin(a + s * 0.9), 0.5)) return "B";
  }
  return null;
}, { shine: false });
const SHELL = make(M, M, (x, y) => {
  // scallop shell: a fan of ribs with a wavy top edge and a little hinge
  const cx = 8, cy = 13, d = Math.hypot(x - cx, y - cy), a = Math.atan2(cy - y, x - cx);
  if (y < cy + 0.4 && a > 0.12 && a < Math.PI - 0.12) {
    const band = (a / Math.PI) * 8, f = band - Math.floor(band);
    if (d < 6.8 + 0.8 * Math.sin(f * Math.PI)) return f < 0.2 || f > 0.8 ? "P" : d < 3 ? "c" : "p";
  }
  if (inPolygon(x, y, [[6.2, 12.6], [9.8, 12.6], [9.2, 14.8], [6.8, 14.8]])) return "P";
  return null;
});
const WAND = make(M, M, (x, y) => {
  if (inPolygon(x, y, starPts(10.2, 5.8, 4.8, 2))) return "y";
  if (line(x, y, 2.4, 14, 8, 8.4, 0.75)) return x < 5 ? "p" : "l";
  if (inCircle(x, y, 3.2, 3.6, 0.8) || inCircle(x, y, 14, 12.4, 0.8)) return "b";
  if (inCircle(x, y, 5.6, 1.6, 0.6)) return "p";
  return null;
});
const OWL = make(M, M, (x, y) => {
  if (inPolygon(x, y, [[2.2, 1.4], [6, 4.4], [2.6, 5.6]]) || inPolygon(x, y, [[13.8, 1.4], [10, 4.4], [13.4, 5.6]])) return "L";
  if (y > 14 && (inEllipse(x, y, 6, 14.8, 1.2, 0.8) || inEllipse(x, y, 10, 14.8, 1.2, 0.8))) return "Y";
  if (!inEllipse(x, y, 8, 9, 6.2, 6)) return null;
  for (const ex of [5.3, 10.7]) {
    if (Math.abs(x - ex - 0.4) < 1 && Math.abs(y - 7.6) < 1) return "o";
    if (inCircle(x, y, ex, 7.4, 2.5)) return "w";
  }
  if (inPolygon(x, y, [[7, 8.6], [9, 8.6], [8, 10.6]])) return "Y";
  if (inEllipse(x, y, 8, 12.4, 3.4, 2.6)) return Math.floor(y) % 2 === 0 && Math.floor(x) % 2 === 0 ? "l" : "c";
  return "L";
}, { shine: false });
const SUNFLOWER = make(M, M, (x, y) => {
  const d = Math.hypot(x - 8, y - 8), a = Math.atan2(y - 8, x - 8);
  if (d < 3) return (Math.floor(x) + Math.floor(y)) % 2 ? "K" : "k";
  if (d < 4.4 + 2.8 * Math.abs(Math.cos(a * 5))) return d > 5.4 ? "Y" : "y";
  return null;
}, { shine: false });
const GEM_HEART = make(M, M, (x, y) => {
  const on = inCircle(x, y, 5, 5.4, 3.4) || inCircle(x, y, 11, 5.4, 3.4) || inPolygon(x, y, [[1.7, 6.4], [14.3, 6.4], [8, 14.8]]);
  if (!on) return null;
  if (inCircle(x, y, 4.4, 4.4, 1)) return "w";
  if (Math.abs(x - 8) < 0.5 && y > 4) return "l";
  if (y < 6.4) return x < 8 ? "b" : "l";
  return x < 8 ? "B" : "L";
});
const TIARA = make(M, M, (x, y) => {
  if (inCircle(x, y, 8, 2.6, 1.3)) return "p";
  if (inCircle(x, y, 2, 6.4, 1) || inCircle(x, y, 14, 6.4, 1)) return "y";
  const band = inPolygon(x, y, [[1.8, 13.6], [2, 8], [5, 10], [8, 4.4], [11, 10], [14, 8], [14.2, 13.6], [8, 12.4]]);
  if (!band) return null;
  if (inEllipse(x, y, 8, 8.8, 1.4, 1.8)) return "p";
  if (inCircle(x, y, 4.6, 11.6, 0.8) || inCircle(x, y, 11.4, 11.6, 0.8)) return "b";
  return y > 12 ? "L" : "l";
});
const BALLOON = make(M, M, (x, y) => {
  if (inEllipse(x, y, 8, 6.2, 5, 5.6)) return inEllipse(x, y, 5.8, 4, 0.9, 1.5) ? "w" : x > 10.5 ? "B" : "b";
  if (inPolygon(x, y, [[6.8, 11.4], [9.2, 11.4], [8, 13]])) return "B";
  if (y > 12.8 && y < 15.6 && Math.abs(x - (8 + Math.sin(y * 2) * 0.9)) < 0.5) return "o";
  return null;
});
const FROG = make(M, M, (x, y) => {
  for (const ex of [4.4, 11.6]) {
    if (inCircle(x, y, ex, 5, 0.8)) return "o";
    if (inCircle(x, y, ex, 5, 1.6)) return "w";
    if (inCircle(x, y, ex, 5, 2.7)) return "g";
  }
  if (!inEllipse(x, y, 8, 10.2, 6.8, 4.6)) return null;
  if (Math.abs(y - (10.8 + ((x - 8) / 3.6) ** 2)) < 0.5 && Math.abs(x - 8) < 3.4) return "G";
  if (inEllipse(x, y, 3.6, 10.4, 1.1, 0.6) || inEllipse(x, y, 12.4, 10.4, 1.1, 0.6)) return "p";
  return y > 12.6 ? "G" : "g";
});
const DUCK = make(M, M, (x, y) => {
  if (inEllipse(x, y, 2.4, 6.6, 1.8, 0.9)) return "Y";
  if (inCircle(x, y, 6.2, 5.4, 3.4)) return inCircle(x, y, 5.6, 4.8, 0.7) ? "o" : inEllipse(x, y, 7.6, 6.8, 0.9, 0.5) ? "p" : "y";
  if (inEllipse(x, y, 9.2, 11.2, 5.6, 3.6) || inPolygon(x, y, [[12, 8.6], [15.2, 7.6], [14, 11]]))
    return inEllipse(x, y, 10.2, 10.8, 2.6, 1.5) ? "Y" : "y";
  return null;
});


// --- 2026 batch: more shop pieces, more level gifts and premium pieces that open by watching ads
/** Copy a sprite with some palette keys swapped. */
export function recolor(sprite, map) {
  return { w: sprite.w, h: sprite.h, px: sprite.px.map((k) => (k && map[k]) || k) };
}
const fl = Math.floor;

const DONUT = make(M, M, (x, y) => {
  const d = Math.hypot(x - 8, y - 8.4);
  if (d > 6.9 || d < 2.3) return null;
  if (d < 6.2 && d > 2.7 && y < 9.4 + Math.sin(x * 1.5) * 1.1) {
    const h = (fl(x) * 7 + fl(y) * 5) % 9;
    return h === 0 ? "b" : h === 4 ? "y" : h === 7 && y < 7 ? "w" : "p";
  }
  return y > 11 ? "K" : "k";
});
const MACARON = make(M, M, (x, y) => {
  if (inEllipse(x, y, 8, 6, 6.4, 3.2) && y < 7.6) return y < 4.4 && x < 7 ? "w" : "p";
  if (y >= 7.6 && y < 9.6 && x > 2.2 && x < 13.8) return fl(x) % 3 === 0 ? "c" : "w";
  if (inEllipse(x, y, 8, 10.4, 6.4, 3) && y >= 9.6) return y > 11.6 ? "P" : "p";
  return null;
});
const WATERMELON = make(M, M, (x, y) => {
  if (y < 5) return null;
  const d = Math.hypot(x - 8, y - 4.6);
  if (d > 7.3) return null;
  if (d > 6.3) return "G";
  if (d > 5.5) return "g";
  if ([[5, 7.4], [8, 9.4], [11, 7.4], [6.6, 10], [9.6, 6.6]].some(([a, b]) => inEllipse(x, y, a, b, 0.5, 0.7))) return "n";
  return "r";
}, { shine: false });
const PINEAPPLE = make(M, M, (x, y) => {
  if (inPolygon(x, y, [[8, 0.6], [9.6, 6], [6.4, 6]])) return "G";
  if (inPolygon(x, y, [[3.6, 2], [7.6, 6.4], [5.6, 6.6]]) || inPolygon(x, y, [[12.4, 2], [10.4, 6.6], [8.4, 6.4]])) return "g";
  if (inEllipse(x, y, 8, 10.6, 4.6, 4.8)) return (fl(x) + fl(y)) % 3 === 0 || (fl(x) - fl(y) + 30) % 3 === 0 ? "Y" : "y";
  return null;
});
const AVOCADO = make(M, M, (x, y) => {
  const rx = 3.4 + Math.max(0, y - 3) * 0.32;
  if (!inEllipse(x, y, 8, 8.8, Math.min(rx, 5.8), 6.6)) return null;
  if (!inEllipse(x, y, 8, 9.2, Math.min(rx, 5.8) - 1.2, 5.4)) return "G";
  if (inCircle(x, y, 8, 10.6, 2.5)) {
    if (inCircle(x, y, 7, 10.2, 0.5) || inCircle(x, y, 9, 10.2, 0.5)) return "o";
    return inEllipse(x, y, 8, 11.6, 0.8, 0.5) ? "p" : "k";
  }
  return "g";
});
const CACTUS = make(M, M, (x, y) => {
  if (inPolygon(x, y, [[3.6, 11], [12.4, 11], [11.4, 15.4], [4.6, 15.4]])) return y < 12.4 ? "P" : "p";
  if (inCircle(x, y, 8, 2.6, 1.3)) return "p";
  const body = (x > 5.8 && x < 10.2 && y > 4.6 && y < 11) || inCircle(x, y, 8, 4.8, 2.2);
  const arms = (x > 2.6 && x < 4.8 && y > 5.6 && y < 9.6) || (x > 2.6 && x < 6 && y > 8 && y < 9.6) ||
    (x > 11.2 && x < 13.4 && y > 4 && y < 8.4) || (x > 10 && x < 13.4 && y > 7 && y < 8.4);
  if (body || arms) return Math.abs(x - 8) < 0.5 || Math.abs(x - 3.7) < 0.5 || Math.abs(x - 12.3) < 0.5 ? "G" : "g";
  return null;
});
const LADYBUG = make(M, M, (x, y) => {
  if (line(x, y, 6.6, 3.6, 5, 1, 0.45) || line(x, y, 9.4, 3.6, 11, 1, 0.45)) return "n";
  if (inCircle(x, y, 8, 5, 2.8) && y < 6.6) return inCircle(x, y, 7, 4.6, 0.5) || inCircle(x, y, 9, 4.6, 0.5) ? "w" : "n";
  if (!inCircle(x, y, 8, 9.8, 5.6)) return null;
  if (Math.abs(x - 8) < 0.5 && y > 6) return "n";
  if ([[5.4, 8.4], [10.6, 8.4], [5.8, 12], [10.2, 12]].some(([a, b]) => inCircle(x, y, a, b, 1))) return "n";
  return "r";
});
const BEE = make(M, M, (x, y) => {
  if (inEllipse(x, y, 6.4, 4.2, 2, 2.6) || inEllipse(x, y, 10, 4, 2, 2.6)) return inCircle(x, y, 6, 3.6, 0.6) ? "w" : "b";
  if (inPolygon(x, y, [[1, 9.6], [3.6, 8.4], [3.6, 10.8]])) return "n";
  if (!inEllipse(x, y, 8.4, 9.6, 5.4, 4)) return null;
  if (inCircle(x, y, 11.4, 8.8, 0.6)) return "o";
  if (inEllipse(x, y, 12.2, 10.6, 0.7, 0.5)) return "p";
  return (x > 5.2 && x < 6.8) || (x > 8.2 && x < 9.8) ? "n" : "y";
});
const CHICK = make(M, M, (x, y) => {
  if (inCircle(x, y, 7.4, 2.6, 1) || inCircle(x, y, 8.8, 2.4, 0.9)) return "y";
  if (!inCircle(x, y, 8, 8.8, 5.6)) return null;
  if (y > 10.6 + (fl(x) % 2 ? 0.9 : 0)) return "w";
  if (inCircle(x, y, 6.2, 7.6, 0.6) || inCircle(x, y, 9.8, 7.6, 0.6)) return "o";
  if (inPolygon(x, y, [[7, 8.6], [9, 8.6], [8, 10]])) return "A";
  if (inEllipse(x, y, 4.8, 9.4, 1, 0.6) || inEllipse(x, y, 11.2, 9.4, 1, 0.6)) return "p";
  return "y";
});
const OCTOPUS = make(M, M, (x, y) => {
  const head = inEllipse(x, y, 8, 6.6, 5.4, 5.2) && y < 10;
  // four legs that curl outwards at the tips
  const legs = [[3.4, -1], [6.6, -1], [9.4, 1], [12.6, 1]].some(([cx, dir]) =>
    (Math.abs(x - cx) < 1 && y >= 9 && y < 13.4) || inCircle(x, y, cx + dir * 0.9, 13.6, 1.1));
  if (!head && !legs) return null;
  if (inCircle(x, y, 6.2, 6.8, 0.7) || inCircle(x, y, 9.8, 6.8, 0.7)) return "o";
  if (inEllipse(x, y, 4.6, 8.4, 1, 0.5) || inEllipse(x, y, 11.4, 8.4, 1, 0.5)) return "p";
  return x > 10.8 ? "L" : "l";
});

const PENGUIN = make(M, M, (x, y) => {
  if (inEllipse(x, y, 5.6, 15, 1.6, 0.8) || inEllipse(x, y, 10.4, 15, 1.6, 0.8)) return "a";
  if (inEllipse(x, y, 2.4, 10, 1.1, 3) || inEllipse(x, y, 13.6, 10, 1.1, 3)) return "n";
  if (!inEllipse(x, y, 8, 8.8, 5.4, 6.2)) return null;
  if (inEllipse(x, y, 8, 10, 3.8, 4.8)) {
    if (inCircle(x, y, 6.4, 7.4, 0.6) || inCircle(x, y, 9.6, 7.4, 0.6)) return "o";
    if (inPolygon(x, y, [[7, 8.6], [9, 8.6], [8, 10]])) return "a";
    if (inEllipse(x, y, 5.4, 9.4, 0.8, 0.5) || inEllipse(x, y, 10.6, 9.4, 0.8, 0.5)) return "p";
    return "w";
  }
  return "n";
});
const SAKURA = make(M, M, (x, y) => {
  const d = Math.hypot(x - 8, y - 8);
  if (d < 1.6) return "y";
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5, ca = Math.cos(a), sa = Math.sin(a);
    if (inCircle(x, y, 8 + 6.4 * ca, 8 + 6.4 * sa, 1)) return null; // notch at the petal tip
    if (inCircle(x, y, 8 + 3.8 * ca, 8 + 3.8 * sa, 2.7)) return d < 3 ? "P" : "p";
  }
  return null;
});
const NIGHT_CAT = make(M, M, (x, y) => {
  if (inPolygon(x, y, [[2.4, 1.6], [6.6, 5], [2.6, 7]]) || inPolygon(x, y, [[13.6, 1.6], [9.4, 5], [13.4, 7]]))
    return inPolygon(x, y, [[3.4, 3.4], [5.4, 5.2], [3.4, 6]]) || inPolygon(x, y, [[12.6, 3.4], [10.6, 5.2], [12.6, 6]]) ? "p" : "n";
  if (!inEllipse(x, y, 8, 9.4, 6.2, 5.6)) return null;
  if (inEllipse(x, y, 5.6, 8.6, 1, 1.3) || inEllipse(x, y, 10.4, 8.6, 1, 1.3)) return Math.abs(x - 5.6) < 0.4 || Math.abs(x - 10.4) < 0.4 ? "o" : "y";
  if (inPolygon(x, y, [[7.2, 10.6], [8.8, 10.6], [8, 11.6]])) return "p";
  return "n";
}, { shine: false });
const CRYSTAL_SHARDS = make(M, M, (x, y) => {
  if (inPolygon(x, y, [[8, 1], [10.8, 4.6], [10.2, 14.6], [5.8, 14.6], [5.2, 4.6]])) return Math.abs(x - 7) < 0.5 && y > 4 && y < 11 ? "w" : x < 8 ? "l" : "L";
  if (inPolygon(x, y, [[2.6, 6], [5, 8.2], [5.2, 14.6], [2.2, 14.6], [1.4, 8.8]])) return x < 3.4 ? "b" : "B";
  if (inPolygon(x, y, [[13.4, 5], [14.8, 8.6], [14, 14.6], [11, 14.6], [11, 8]])) return x < 12.6 ? "p" : "P";
  return null;
}, { shine: false });
const CAKE = make(M, M, (x, y) => {
  if (inCircle(x, y, 10.6, 3, 1.7)) return inCircle(x, y, 10, 2.4, 0.5) ? "w" : "r";
  const top = 8.2 - (x - 1.6) * 0.26;
  if (x < 1.6 || x > 14.4 || y > 14 || y < top) return null;
  if (y < top + 1.6 + (fl(x) % 3 === 0 ? 1 : 0)) return "w";
  if (y > 9.8 && y < 11) return "P";
  return x < 3 ? "Y" : "y";
});
const STAR_JAR = make(M, M, (x, y) => {
  if (x > 4.4 && x < 11.6 && y > 1.6 && y < 4.4) return y < 3 ? "P" : "p";
  if (!(x > 2.8 && x < 13.2 && y > 4.4 && y < 15) && !inEllipse(x, y, 8, 5, 4.6, 1)) return null;
  if (inPolygon(x, y, starPts(6.6, 8.8, 2.8, 1.2)) || inPolygon(x, y, starPts(10.2, 12, 2.6, 1.1))) return "y";
  if (inCircle(x, y, 10.6, 7.2, 0.7) || inCircle(x, y, 5.6, 12.8, 0.7)) return "p";
  if (Math.abs(x - 4.2) < 0.5 && y > 6 && y < 12) return "w";
  return "b";
}, { shine: false });
const LOVE_LETTER = make(M, M, (x, y) => {
  if (!(x > 1.4 && x < 14.6 && y > 3.6 && y < 12.6)) return null;
  const heart = inCircle(x, y, 7.1, 8.4, 1.1) || inCircle(x, y, 8.9, 8.4, 1.1) || inPolygon(x, y, [[5.9, 8.8], [10.1, 8.8], [8, 11]]);
  if (heart) return "r";
  if (line(x, y, 1.6, 3.8, 8, 9, 0.5) || line(x, y, 14.4, 3.8, 8, 9, 0.5)) return "l";
  return y > 11.4 ? "c" : "w";
}, { shine: false });
const RAIN_CLOUD = make(M, M, (x, y) => {
  if ([[4.6, 12.8], [8, 13.8], [11.4, 12.8]].some(([a, b]) => inEllipse(x, y, a, b, 1, 1.5))) return "b";
  const on = (inCircle(x, y, 5, 5.8, 2.8) || inCircle(x, y, 8.6, 4.4, 3.4) || inCircle(x, y, 11.8, 6, 2.6) || (y > 5.8 && x > 2.4 && x < 14.2)) && y < 8.8;
  if (!on) return null;
  if (inCircle(x, y, 6.6, 6.4, 0.6) || inCircle(x, y, 10.4, 6.4, 0.6)) return "o";
  if (inEllipse(x, y, 5, 7.6, 0.9, 0.5) || inEllipse(x, y, 12, 7.6, 0.9, 0.5)) return "p";
  return y > 7.8 ? "l" : "w";
});
const MOON_RING = make(M, M, (x, y) => {
  if (inPolygon(x, y, [[5.4, 2.4], [10.6, 2.4], [12, 4.4], [8, 8.2], [4, 4.4]])) return y < 4.4 ? (x < 8 ? "w" : "b") : x < 8 ? "l" : "L";
  const d = Math.hypot(x - 8, y - 11);
  if (d < 4.6 && d > 3.2) return y < 9.4 ? "Y" : "y";
  return null;
}, { shine: false });
const SPELL_BOOK = make(M, M, (x, y) => {
  if (x > 2 && x < 14 && y > 2 && y < 14.6) {
    if (x > 12.4 && y > 3) return fl(y) % 2 ? "c" : "w"; // page edges
    if (x < 3.8) return "P";
    if (inPolygon(x, y, starPts(8.4, 8, 3.4, 1.4))) return "y";
    if (inCircle(x, y, 5.4, 4.4, 0.6) || inCircle(x, y, 11, 12.4, 0.6)) return "y";
    return "p";
  }
  return null;
});

// premium pieces (watch ads)
const UNICORN = make(M, M, (x, y) => {
  if (inPolygon(x, y, [[8.2, 5.2], [10.4, 5.8], [13, 0.6]])) return (fl(x + y) % 2) ? "Y" : "y";
  if (inCircle(x, y, 3.2, 6.6, 2.1)) return "p";
  if (inCircle(x, y, 2.6, 9.6, 2.1)) return "l";
  if (inCircle(x, y, 3.2, 12.8, 2.1)) return "b";
  if (inPolygon(x, y, [[4.6, 5.8], [6.8, 4.8], [4.8, 2.2]])) return inPolygon(x, y, [[5.2, 5], [6, 4.8], [5.2, 3.6]]) ? "p" : "w";
  if (inPolygon(x, y, [[4.4, 11.6], [9.4, 12], [10, 15.4], [4, 15.4]])) return "w";
  if (inCircle(x, y, 7.4, 8.8, 4.2) || inEllipse(x, y, 10.8, 10.8, 3.2, 2.4)) {
    if (inCircle(x, y, 8.6, 8.2, 0.75)) return "o";
    if (inEllipse(x, y, 9.4, 10.4, 0.9, 0.5)) return "p";
    if (inCircle(x, y, 12.6, 10.6, 0.45)) return "l";
    return "w";
  }
  return null;
}, { shine: false });
const BABY_DRAGON = make(M, M, (x, y) => {
  if (inPolygon(x, y, [[5, 3.4], [6.4, 2.8], [4.8, 0.6]]) || inPolygon(x, y, [[11, 3.4], [9.6, 2.8], [11.2, 0.6]])) return "y";
  if (inPolygon(x, y, [[3.4, 10], [0.6, 7], [1.2, 12.6]]) || inPolygon(x, y, [[12.6, 10], [15.4, 7], [14.8, 12.6]])) return "p";
  if (inEllipse(x, y, 8, 12.4, 4.4, 3.2)) return inEllipse(x, y, 8, 12.8, 2.4, 2.2) ? "c" : "g";
  if (!inEllipse(x, y, 8, 7, 5, 4.4)) return null;
  if (inCircle(x, y, 6, 6.6, 1.1) || inCircle(x, y, 10, 6.6, 1.1)) return inCircle(x, y, 5.6, 6.2, 0.4) || inCircle(x, y, 9.6, 6.2, 0.4) ? "w" : "o";
  if (inEllipse(x, y, 4.2, 8.6, 0.8, 0.5) || inEllipse(x, y, 11.8, 8.6, 0.8, 0.5)) return "p";
  return x > 11 ? "G" : "g";
}, { shine: false });
// a little mermaid: pink hair with a shell clip, shell top and a teal tail that curls into a lilac fin
const MERMAID_TAIL = drawn([
  "................",
  ".....pppppp.....",
  "....pppppppp....",
  "...pyyppppPpp...",
  "...pPccccccPp...",
  "...pcoccccocp...",
  "...pcoccccocp...",
  "...pqccPPccqp...",
  "..ppPccccccPpp..",
  "..pPp.cccc.pPp..",
  "..pp.lLccLl.pp..",
  ".....ttttTt.....",
  ".....tTtttTt.ll.",
  "......tttTttlLl.",
  "........tTtlLl..",
  "................",
]);
// rainbow bands, two rows each, with a gloss on the left lobe
const RAINBOW_HEART = drawn([
  "................",
  "................",
  "..rrrr....rrrr..",
  ".rrwrrr..rrrrrr.",
  ".awaaaaaaaaaaaa.",
  ".aaaaaaaaaaaaaa.",
  ".yyyyyyyyyyyyyy.",
  "..yyyyyyyyyyyy..",
  "...gggggggggg...",
  "....gggggggg....",
  ".....bbbbbb.....",
  "......bbbb......",
  ".......ll.......",
  "................",
  "................",
  "................",
]);
// the moon fairy: lilac hair, light blue wings either side of a pink dress, and a sparkle
const FAIRY = drawn([
  "................",
  ".....lllll...y..",
  "....lllllll.yyy.",
  "...llLllLlll.y..",
  "...lLccccccLl...",
  "...lcoccccocl...",
  "...lcoccccocl...",
  "...lqccPPccql...",
  ".ii.lccccccl.ii.",
  "ihhi.llppll.ihhi",
  "ihhhi.pppp.ihhhi",
  ".ihhi.pPpp.ihhi.",
  "..ii.ppPPpp.ii..",
  ".....pPPPPp.....",
  "....PPPPPPPP....",
  "................",
]);


// =====================================================================
// More shop pieces: hand-drawn animals and treats (coins) and special ones (rewarded ads)
// =====================================================================
const HAMSTER = fromRows([
  "................",
  "...oo......oo...",
  "..oDpo....opDo..",
  "..oDDoooooooDo..",
  ".oDDDDDDDDDDDDo.",
  ".oDwDDDDDDDDDEo.",
  "oDDDoDDDDDDoDDEo",
  "oDDDoDDDDDDoDDEo",
  "oDppDccccccDppEo",
  "oDDDcccKKcccDDEo",
  "oDDcccccccccDDEo",
  "oDDccccccccccDEo",
  ".oDDccccccccDEo.",
  ".oDDDccccccDDEo.",
  "..ooDpDDDDpDoo..",
  "....oooooooo....",
]);
const HEDGEHOG = make(M, M, (x, y) => {
  const fx = Math.floor(x), fy = Math.floor(y);
  const face = inEllipse(x, y, 4.8, 10.4, 3.6, 3);
  const back = inEllipse(x, y, 9.4, 9.8, 5.6, 4.4) || (inPolygon(x, y, starPts(9.4, 9.6, 6.3, 4.6, 9)) && y < 12.2);
  const feet = inEllipse(x, y, 6.4, 14.2, 1.3, 0.9) || inEllipse(x, y, 11.6, 14.2, 1.3, 0.9);
  if (fx === 1 && fy === 10) return "n"; // nose
  if (face) return fx === 4 && fy === 9 ? "n" : fx === 5 && fy === 11 ? "p" : "c";
  if (back) return (fx + fy) % 3 === 0 ? "k" : "K";
  if (feet) return "K";
  return null;
});
const PANDA = fromRows([
  "................",
  "..ooo......ooo..",
  ".onnno....onnno.",
  ".onnnoooooonnno.",
  ".onnwwwwwwwwnno.",
  ".owwwwwwwwwwwwo.",
  "owwnnwwwwwwnnwwo",
  "ownwnwwwwwwnwnwo",
  "ownnnwwwwwwnnnwo",
  "owpnwwwnnwwwnpwo",
  "owpwwwwwwwwwwpwo",
  ".owwwwwwwwwwwwo.",
  ".onnowwwwwwonno.",
  ".onnnwwwwwwnnno.",
  "..oonnwwwwnnoo..",
  "....oooooooo....",
]);
const FOX = fromRows([
  "................",
  ".oo..........oo.",
  ".oAo........oAo.",
  ".oAao......oaAo.",
  ".oapaooooooapao.",
  ".oappaaaaaappao.",
  "oaaaaaaaaaaaaaAo",
  "oawaaaaaaaaaaaAo",
  "oaaaoaaaaaaoaaAo",
  "owwaoaaaaaaoawwo",
  "owwpwaaaaaawpwwo",
  ".owwwwwnnwwwwwo.",
  "..owwwwwwwwwwo..",
  "...oowwwwwwoo...",
  ".....oowwoo.....",
  ".......oo.......",
]);
const KOALA = fromRows([
  "................",
  ".oooo......oooo.",
  "oeeeeo....oeeeeo",
  "oeddeooooooeddeo",
  "oeddeeeeeeeeddeo",
  ".oeweeeeeeeeeeo.",
  ".oeeeeeeeeeeeeo.",
  "oeeeoeeeeeeoeeeo",
  "oeeeoennnneoeeeo",
  "oepeeennnneeepeo",
  "oeeeeeenneeeeeeo",
  ".oeeeeeeeeeeeeo.",
  ".oeeeddddddeeeo.",
  "..oeeddddddeeo..",
  "...ooeeeeeeoo...",
  ".....oooooo.....",
]);
const SEAL = make(M, M, (x, y) => {
  const fx = Math.floor(x), fy = Math.floor(y);
  // a striped ball balanced on the nose
  if (inCircle(x, y, 4.6, 2.6, 2)) return fx === 3 && fy === 1 ? "w" : fy === 2 ? "y" : "r";
  const head = inCircle(x, y, 4.8, 8, 3.4);
  const body = inEllipse(x, y, 9.4, 11.4, 5.8, 3.2);
  const tail = inPolygon(x, y, [[13.4, 11], [15.6, 8.4], [15.4, 11.4], [15.6, 14], [13.4, 13]]);
  const flipper = inEllipse(x, y, 7.6, 13.8, 2, 1.1);
  if (head) {
    if ((fx === 3 || fx === 6) && fy === 7) return "n";
    if ((fx === 2 || fx === 7) && fy === 9) return "p";
    if ((fx === 4 || fx === 5) && fy === 10) return "n";
    return "i";
  }
  if (flipper) return "j";
  if (body) return y > 12.6 ? "h" : "i";
  if (tail) return "j";
  return null;
});
const TURTLE = fromRows([
  "................",
  "................",
  "................",
  ".......oooooo...",
  "......owgggggo..",
  ".....oggGGGgggo.",
  ".ooooggGgggGgggo",
  "ogngoGgGgggGgGgo",
  "ogggoGggGGGggGgo",
  "ogpgoyyyyyyyyyyo",
  ".ooooggoooooggoo",
  "....oggo...oggo.",
  ".....oo.....oo..",
  "................",
  "................",
  "................",
]);
const BOBA = fromRows([
  "..........oo....",
  ".........oPo....",
  "........oPo.....",
  "....ooooPoooo...",
  "...owwwwPwwwwo..",
  "..oddddddddddo..",
  "..oooooooooooo..",
  "...oDwDDDDDDDo..",
  "...oDDDDDDDDDo..",
  "...oDDoDDDoDDo..",
  "...oDpDDKDDpDo..",
  "....oDDDDDDDo...",
  "....onDnDnDno...",
  "....oDnDnDnDo...",
  ".....ooooooo....",
  "................",
]);
const SHIBA = fromRows([
  "................",
  "................",
  "..oo........oo..",
  ".oaao......oaao.",
  ".oacaooooooacao.",
  "oaaaaaaaaaaaaaao",
  "oawaaaaaaaaaaaAo",
  "oaaacaaaaaacaaAo",
  "oaaaoaaaaaaoaaAo",
  "oaccoccccccoccao",
  "occpcccnncccpcco",
  ".occccoccocccco.",
  "..occccppcccco..",
  "...ooccccccoo...",
  ".....oooooo.....",
  "................",
]);
const STRAWBERRY_MILK = fromRows([
  "................",
  "......oooo......",
  ".....owwwwo.....",
  "....owwwwwwo....",
  "...owwwwwwwwo...",
  "...oppppppppo...",
  "...owwwwwwwPo...",
  "...owwowwowPo...",
  "...owwowwowPo...",
  "...owpwKKwpPo...",
  "...opppggppPo...",
  "...opprrrrpPo...",
  "...oppprrppPo...",
  "...oppppppPPo...",
  "...oooooooooo...",
  "................",
]);
// --- special pieces for rewarded ads
const ANGEL_HEART = fromRows([
  "................",
  "................",
  ".....oooooo.....",
  "....oyywwyyo....",
  ".....oooooo.....",
  "oo............oo",
  "owo.ooo..ooo.owo",
  "owworrroorrrowwo",
  "owlorwrrrrrrolwo",
  ".owlorrrrrrolwo.",
  "..oo.orrrrPo.oo.",
  "......orrPo.....",
  ".......oPo......",
  "........o.......",
  "................",
  "................",
]);
const COTTON_CANDY = make(M, M, (x, y) => {
  if (x > 7 && x < 9 && y > 11.4) return y > 14.2 ? "K" : "c"; // the stick
  const blobs = [[5, 5.4, 3.4], [10.6, 4.6, 3.6], [8, 7.6, 4.2], [3.8, 8.4, 2.6], [12.3, 8.4, 2.6]];
  if (!blobs.some(([cx, cy, r]) => inCircle(x, y, cx, cy, r))) return null;
  const fx = Math.floor(x), fy = Math.floor(y);
  if (fy === 8 && (fx === 6 || fx === 10)) return "n"; // eyes
  if (fy === 9 && (fx === 5 || fx === 11)) return "P"; // cheeks
  if (fy === 9 && fx === 8) return "n"; // mouth
  if (inCircle(x, y, 4.2, 4.2, 1.1) || inCircle(x, y, 10, 3.2, 0.9)) return "7";
  if (inCircle(x, y, 8, 7.6, 4.2)) return "8";
  return inCircle(x, y, 10.6, 4.6, 3.6) ? "i" : x > 9 ? "e" : "p";
});
const STAR_WHALE = make(M, M, (x, y) => {
  const body = inEllipse(x, y, 9, 10, 6.4, 4.2);
  const tail = inPolygon(x, y, [[3.4, 10.6], [0.6, 6.6], [1.4, 5.2], [2.8, 6.8], [4, 4.6], [4.8, 6], [4.4, 9.6]]);
  const fx = Math.floor(x), fy = Math.floor(y);
  // a spout of water with a little star on top
  if ((fx === 11 && fy >= 3 && fy <= 5) || (fx === 10 && fy === 3) || (fx === 12 && fy === 3)) return "i";
  if ((fx === 11 && fy === 1) || (fy === 0 && fx === 11) || (fy === 1 && (fx === 10 || fx === 12))) return "y";
  if (!body && !tail) return null;
  if (fx === 12 && (fy === 9 || fy === 10)) return "n"; // eye
  if (fx === 13 && fy === 11) return "p";
  if ([[6, 7], [9, 7], [7, 9], [4, 8], [10, 8]].some(([a, b]) => a === fx && b === fy)) return "y";
  if (body && y > 11.6) return fy % 2 ? "h" : "i"; // striped belly
  return "B";
});
const ASTRO_BUNNY = fromRows([
  ".....oooooo.....",
  "...ooiiiiiioo...",
  "..oiwooiiooiio..",
  ".oiwowpoopwoiio.",
  "oiwiowpoopwoiiio",
  "oiiiowpoopwoiiio",
  "oiioowwoowwooiio",
  "oiowwwwwwwwwwoio",
  "oiowwnwwwwnwwoio",
  "oiowwnwwwwnwwoio",
  "oiowpwwppwwpwoio",
  "oiiowwwwwwwwoiio",
  ".oiiooooooooiio.",
  "..ollllllllllo..",
  ".olllllyylllllo.",
  ".oooooooooooooo.",
]);
const MOON_FOX = layer(
  make(M, M, (x, y) => (inEllipse(x, y, 2.4, 12.4, 2.2, 3.2) || inEllipse(x, y, 13.6, 12.4, 2.2, 3.2) ? (y < 10.6 ? "w" : "l") : null), { shine: false }),
  recolor(FOX, { a: "w", A: "d", p: "l", n: "P" }),
  fromRows([
    "................", "................", "................", "................",
    "........y.......", ".......y........", "........y.......", "................",
    "...r........r...", "................", "................", "................",
    "................", "................", "................", "................",
  ]),
);
const PHOENIX = make(M, M, (x, y) => {
  const fx = Math.floor(x), fy = Math.floor(y);
  const body = inCircle(x, y, 8, 9.4, 4.4);
  const crest = inPolygon(x, y, [[6.6, 5.4], [6.2, 3], [7.6, 4.4]]) || inPolygon(x, y, [[7, 5.2], [8, 0.2], [9, 5.2]]) ||
    inPolygon(x, y, [[9.4, 5.4], [9.8, 3], [8.4, 4.4]]);
  const wingL = inPolygon(x, y, [[4.4, 8], [0.4, 3.6], [1.6, 7], [0.2, 8.4], [2, 9.8], [0.8, 11.6], [4.6, 11.4]]);
  const wingR = inPolygon(x, y, [[11.6, 8], [15.6, 3.6], [14.4, 7], [15.8, 8.4], [14, 9.8], [15.2, 11.6], [11.4, 11.4]]);
  const tail = inPolygon(x, y, [[6, 12.6], [4.8, 15.8], [6.8, 14.4], [8, 15.9], [9.2, 14.4], [11.2, 15.8], [10, 12.6]]);
  if (body) {
    if ((fx === 6 || fx === 9) && (fy === 8 || fy === 9)) return "n"; // eyes
    if ((fx === 7 || fx === 8) && fy === 10) return "Y"; // beak
    if ((fx === 5 || fx === 10) && fy === 10) return "p";
    return inEllipse(x, y, 8, 11.6, 2.8, 2.2) ? "y" : "a";
  }
  if (wingL || wingR) {
    const out = wingL ? 4.4 - x : x - 11.6;
    return out > 2.8 ? "r" : out > 1.4 ? "A" : "a";
  }
  if (crest) return y < 3 ? "r" : "a";
  if (tail) return y > 14.4 ? "r" : "A";
  return null;
});

// Ay Botu, the little robot that makes new levels and pieces
export const BOT_FACE = make(M, M, (x, y) => {
  if (inCircle(x, y, 8, 2.2, 1.5)) return inCircle(x, y, 7.6, 1.8, 0.5) ? "w" : "y";
  if (Math.abs(x - 8) < 0.5 && y > 3.6 && y < 4.6) return "L";
  if ((x > 0.8 && x < 2.4 && y > 6.4 && y < 9.6) || (x > 13.6 && x < 15.2 && y > 6.4 && y < 9.6)) return "L";
  if (x > 4.6 && x < 11.4 && y > 12 && y < 15.6) return inCircle(x, y, 7.4, 13.6, 0.7) || inCircle(x, y, 8.6, 13.6, 0.7) || inPolygon(x, y, [[6.6, 13.9], [9.4, 13.9], [8, 15.3]]) ? "p" : "L";
  const head = x > 2.4 && x < 13.6 && y > 4.6 && y < 12 &&
    !(x < 3.4 && y < 5.6) && !(x > 12.6 && y < 5.6) && !(x < 3.4 && y > 11) && !(x > 12.6 && y > 11);
  if (!head) return null;
  if (x > 4 && x < 12 && y > 6 && y < 10.4) {
    const c = Math.floor(x), r = Math.floor(y);
    if ((r === 6 || r === 7) && (c === 5 || c === 6 || c === 9 || c === 10)) return "b"; // eyes
    if (r === 9 && (c === 7 || c === 8)) return "p"; // mouth
    return "n";
  }
  if (inEllipse(x, y, 3.8, 10.8, 0.7, 0.5) || inEllipse(x, y, 12.2, 10.8, 0.7, 0.5)) return "p";
  return "l";
}, { shine: false });

// =====================================================================
// The bot's pieces: Ay Botu makes a new gift piece for every 20 levels after the hand-made gifts.
// Each one is a base drawing in a colour theme with an accessory, e.g. "Taçlı Nane Kedi".
// They are made from their number alone, so piece N is the same for every player.
// =====================================================================
const BOT_BASES = [
  ["Tavşan", BUNNY, true], ["Kedi", CAT, true], ["Yıldız", STAR], ["Kalp", HEART], ["Hilal", MOON], ["Ayıcık", TEDDY, true],
  ["Baykuş", OWL, true], ["Kurbağa", FROG, true], ["Ördek", DUCK, [[5, 4]]], ["Penguen", PENGUIN, true], ["Civciv", CHICK, true], ["Ahtapot", OCTOPUS, true],
  ["Hayalet", GHOST, true], ["Balon", BALLOON], ["Kabuk", SHELL], ["Kelebek", BUTTERFLY], ["Lale", TULIP], ["Kiraz", CHERRY],
  ["Donut", DONUT], ["Makaron", MACARON], ["Lolipop", LOLLIPOP], ["Dondurma", ICECREAM], ["Yonca", CLOVER],
  ["Ayçiçeği", SUNFLOWER], ["Elmas", GEM], ["Mantar", STICKER_SPRITES.mushroom],
];
const BOT_THEMES = [
  ["Altın", "123"], ["Nane", "456"], ["Şeker", "789"], ["Lavanta", "def"],
  ["Buz", "hij"], ["Mercan", "mqs"], ["Limon", "uvx"], ["Şeftali", "zDE"],
];
const LIGHT = new Set(["w", "c"]), DARK = new Set(["P", "L", "Y", "B", "G", "T", "A", "K"]);
/** Palette swap by brightness: whites become the theme's light, mids its mid, shades its dark. */
function theme(sprite, [light, mid, dark]) {
  return { w: sprite.w, h: sprite.h, px: sprite.px.map((k) => (!k || k === "o" || k === "n" ? k : LIGHT.has(k) ? light : DARK.has(k) ? dark : mid)) };
}
const ACCESSORIES = [
  ["", null],
  ["Taçlı", make(M, M, (x, y) => (inPolygon(x, y, [[9.6, 6], [9.6, 0.6], [11.4, 2.6], [12.8, 0.2], [14.2, 2.6], [16, 0.6], [16, 6]])
    ? (inCircle(x, y, 12.8, 4.4, 0.8) ? "r" : y > 5 ? "Y" : "y") : null), { shine: false })],
  ["Kurdeleli", make(M, M, (x, y) => (inCircle(x, y, 13, 3, 0.9) ? "P"
    : inPolygon(x, y, [[13, 3], [10.4, 1], [10.4, 5]]) || inPolygon(x, y, [[13, 3], [15.6, 1], [15.6, 5]]) ? "p" : null), { shine: false })],
  ["Yıldızlı", make(M, M, (x, y) => (inPolygon(x, y, starPts(13, 3.2, 3, 1.3)) ? "y" : null), { shine: false })],
  ["Kalpli", make(M, M, (x, y) => (inCircle(x, y, 12, 2.4, 1.3) || inCircle(x, y, 14.2, 2.4, 1.3) ||
    inPolygon(x, y, [[10.7, 2.8], [15.5, 2.8], [13.1, 5.6]]) ? "r" : null), { shine: false })],
];
// every combination once (26 x 8 x 5 = 1040 pieces) in an order where the drawing changes every time
const BOT_BASE_ORDER = (() => {
  const order = BOT_BASES.map((_, i) => i);
  let seed = 2026;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
})();
const BOT_TOTAL = BOT_BASES.length * BOT_THEMES.length * ACCESSORIES.length;
function botCombo(k) {
  const nb = BOT_BASES.length, r = k % nb, j = Math.floor(k / nb) % (BOT_THEMES.length * ACCESSORIES.length);
  return [BOT_BASE_ORDER[r], (j + r) % BOT_THEMES.length, (Math.floor(j / BOT_THEMES.length) + r) % ACCESSORIES.length];
}
export const BOT_GIFT_FROM = 400; // first bot gift after this many cleared levels
export const BOT_GIFT_EVERY = 20;
const botCache = new Map();

/** The k-th piece made by the bot (k = 0, 1, 2, ...). */
export function botPiece(k) {
  if (!botCache.has(k)) {
    const [b, t, a] = botCombo(k), round = Math.floor(k / BOT_TOTAL);
    const [baseName, base, face = false] = BOT_BASES[b], [themeName, keys] = BOT_THEMES[t], [accName, acc] = ACCESSORIES[a];
    const body = theme(base, keys);
    botCache.set(k, {
      id: `bot-${k}`, bot: true, price: 0, unlock: BOT_GIFT_FROM + k * BOT_GIFT_EVERY, face,
      name: [accName, themeName, baseName].filter(Boolean).join(" ") + (round ? ` ${"✦".repeat(Math.min(round, 3))}` : ""),
      sprite: acc ? layer(body, acc) : body,
    });
  }
  return botCache.get(k);
}

/** Bot pieces a player with `cleared` levels has earned, plus the next `ahead` still to come. */
export function botPiecesFor(cleared, ahead = 3) {
  const earned = cleared < BOT_GIFT_FROM ? 0 : Math.floor((cleared - BOT_GIFT_FROM) / BOT_GIFT_EVERY) + 1;
  return [...Array(earned + ahead)].map((_, k) => botPiece(k));
}

/**
 * Pieces the player can put on the board. Free ones are owned from the start, `unlock` ones
 * open after that many cleared levels (both modes), and the rest are bought with coins.
 */
/** The player's mark on the moon board: a chunky white pixel cross with an outline, like a little sticker. */
export const MARK_X = drawn([
  "...........",
  ".ww.....ww.",
  ".www...www.",
  "..www.www..",
  "...wwwww...",
  "....www....",
  "...wwwww...",
  "..www.www..",
  ".www...www.",
  ".ww.....ww.",
  "...........",
]);
// the moon princess: long golden hair, a gold crown with a blue gem and a night-blue gown with little gold stars
const MOON_PRINCESS = drawn([
  "................",
  ".....y.yy.y.....",
  ".....yybbyy.....",
  "....oooooooo....",
  "...yyyyyyyyyy...",
  "..yyYYccccYYyy..",
  "..yYcoccccocYy..",
  "..yYcoccccocYy..",
  "..yYqccPPccqYy..",
  "..yyYYccccYYyy..",
  "..yyy.bBBb.yyy..",
  "..Yyy.bBBb.yyY..",
  "..YY.bbBBbb.YY..",
  "....bbbyBbbb....",
  "...bybbBBbbyb...",
  "................",
]);
/** A copy of a sprite with some pixels changed: [x, y, key] (key null clears the pixel). */
function edit(sprite, changes) {
  const px = sprite.px.slice();
  for (const [x, y, k] of changes) px[y * sprite.w + x] = k;
  return { w: sprite.w, h: sprite.h, px };
}
// the panda's eyes sit in its dark patches and the night cat's are yellow, so their smiles are drawn by hand
const PANDA_HAPPY = edit(PANDA, [
  // each dark patch grows round its eye and holds a white ^ (the left side, mirrored for the right)
  ...[
    [2, 6, "n"], [3, 6, "n"], [4, 6, "n"],
    [1, 7, "n"], [2, 7, "n"], [3, 7, "w"], [4, 7, "n"], [5, 7, "n"],
    [1, 8, "n"], [2, 8, "w"], [3, 8, "n"], [4, 8, "w"], [5, 8, "n"],
    [2, 9, "n"], [3, 9, "n"], [4, 9, "n"],
    [2, 10, "p"], [3, 10, "p"],
  ].flatMap(([x, y, k]) => [[x, y, k], [15 - x, y, k]]),
]);
const NIGHT_CAT_HAPPY = edit(NIGHT_CAT, [
  [5, 7, "n"], [5, 8, "n"], [5, 9, "n"], [6, 8, "n"], [10, 7, "n"], [10, 8, "n"], [10, 9, "n"], [9, 8, "n"],
  [4, 9, "y"], [5, 8, "y"], [6, 9, "y"], [9, 9, "y"], [10, 8, "y"], [11, 9, "y"], // yellow closed eyes: ^ ^
  [3, 10, "p"], [12, 10, "p"], // blush
]);
export const PIECES = [
  { id: "bunny", name: "Ay Tavşanı", price: 0, sprite: BUNNY, face: true },
  { id: "star", name: "Yıldız", price: 0, sprite: STAR },
  // gifts: open after clearing this many levels (both modes count)
  { id: "moon", name: "Hilal", price: 0, unlock: 3, sprite: MOON },
  { id: "butterfly", name: "Kelebek", price: 0, unlock: 5, sprite: BUTTERFLY },
  { id: "cat", name: "Lila Kedi", price: 0, unlock: 8, sprite: CAT, face: true },
  { id: "gift", name: "Hediye Kutusu", price: 0, unlock: 12, sprite: GIFT },
  { id: "sun", name: "Güneş", price: 0, unlock: 15, sprite: SUN, face: true },
  { id: "lollipop", name: "Lolipop", price: 0, unlock: 20, sprite: LOLLIPOP },
  { id: "planet", name: "Gezegen", price: 0, unlock: 25, sprite: PLANET },
  { id: "shootingstar", name: "Kayan Yıldız", price: 0, unlock: 30, sprite: SHOOTING_STAR },
  { id: "bow", name: "Kurdele", price: 0, unlock: 35, sprite: STICKER_SPRITES.bow },
  { id: "icecream", name: "Dondurma", price: 0, unlock: 42, sprite: ICECREAM },
  { id: "crown", name: "Taç", price: 0, unlock: 50, sprite: CROWN },
  { id: "teddy", name: "Ayıcık", price: 0, unlock: 60, sprite: TEDDY, face: true },
  { id: "snowflake", name: "Kar Tanesi", price: 0, unlock: 70, sprite: SNOWFLAKE },
  { id: "moonbunny", name: "Ay Prensesi", price: 0, unlock: 80, sprite: MOON_PRINCESS, face: true },
  { id: "shell", name: "Deniz Kabuğu", price: 0, unlock: 95, sprite: SHELL },
  { id: "wand", name: "Sihirli Asa", price: 0, unlock: 110, sprite: WAND },
  { id: "owl", name: "Bilge Baykuş", price: 0, unlock: 130, sprite: OWL, face: true },
  { id: "sunflower", name: "Ayçiçeği", price: 0, unlock: 150, sprite: SUNFLOWER },
  { id: "gemheart", name: "Elmas Kalp", price: 0, unlock: 170, sprite: GEM_HEART },
  { id: "tiara", name: "Prenses Tacı", price: 0, unlock: 190, sprite: TIARA },
  { id: "sakura", name: "Sakura", price: 0, unlock: 205, sprite: SAKURA },
  { id: "penguin", name: "Penguen", price: 0, unlock: 220, sprite: PENGUIN, face: true },
  { id: "letter", name: "Aşk Mektubu", price: 0, unlock: 235, sprite: LOVE_LETTER },
  { id: "raincloud", name: "Yağmur Bulutu", price: 0, unlock: 250, sprite: RAIN_CLOUD, face: true },
  { id: "cake", name: "Pasta Dilimi", price: 0, unlock: 265, sprite: CAKE },
  { id: "nightcat", name: "Gece Kedisi", price: 0, unlock: 285, sprite: NIGHT_CAT, happy: NIGHT_CAT_HAPPY },
  { id: "starjar", name: "Yıldız Kavanozu", price: 0, unlock: 305, sprite: STAR_JAR },
  { id: "shards", name: "Kristaller", price: 0, unlock: 325, sprite: CRYSTAL_SHARDS },
  { id: "spellbook", name: "Büyü Kitabı", price: 0, unlock: 350, sprite: SPELL_BOOK },
  { id: "moonring", name: "Ay Taşı Yüzük", price: 0, unlock: 380, sprite: MOON_RING },
  // shop: bought with coins
  { id: "heart", name: "Kalp", price: 25, sprite: HEART },
  { id: "clover", name: "Yonca", price: 35, sprite: CLOVER },
  { id: "strawberry", name: "Çilek", price: 40, sprite: STICKER_SPRITES.strawberry },
  { id: "balloon", name: "Balon", price: 45, sprite: BALLOON },
  { id: "cherry", name: "Kiraz", price: 50, sprite: CHERRY },
  { id: "cupcake", name: "Kek", price: 60, sprite: STICKER_SPRITES.cupcake },
  { id: "donut", name: "Donut", price: 60, sprite: DONUT },
  { id: "strawberrymilk", name: "Çilekli Süt", price: 65, sprite: STRAWBERRY_MILK, face: true },
  { id: "tulip", name: "Lale", price: 70, sprite: TULIP },
  { id: "macaron", name: "Makaron", price: 75, sprite: MACARON },
  { id: "mushroom", name: "Mantar", price: 80, sprite: STICKER_SPRITES.mushroom },
  { id: "watermelon", name: "Karpuz", price: 85, sprite: WATERMELON },
  { id: "duck", name: "Yavru Ördek", price: 90, sprite: DUCK, face: [[5, 4]] },
  { id: "chick", name: "Civciv", price: 95, sprite: CHICK, face: true },
  { id: "cloudpal", name: "Bulut Dostu", price: 100, sprite: STICKER_SPRITES.cloudpal, face: true },
  { id: "ladybug", name: "Uğur Böceği", price: 105, sprite: LADYBUG },
  { id: "frog", name: "Kurbağacık", price: 110, sprite: FROG, face: true },
  { id: "pineapple", name: "Ananas", price: 115, sprite: PINEAPPLE },
  { id: "ghost", name: "Hayaletçik", price: 120, sprite: GHOST, face: true },
  { id: "boba", name: "Boba Çayı", price: 125, sprite: BOBA, face: true },
  { id: "teacup", name: "Çay Fincanı", price: 130, sprite: STICKER_SPRITES.teacup },
  { id: "hamster", name: "Hamster", price: 135, sprite: HAMSTER, face: true },
  { id: "bee", name: "Bal Arısı", price: 140, sprite: BEE },
  { id: "hedgehog", name: "Kirpi", price: 145, sprite: HEDGEHOG, face: [[4, 9]] },
  { id: "crystal", name: "Kristal Küre", price: 150, sprite: STICKER_SPRITES.crystal },
  { id: "seal", name: "Yavru Fok", price: 155, sprite: SEAL, face: true },
  { id: "avocado", name: "Avokado", price: 160, sprite: AVOCADO },
  { id: "cactus", name: "Kaktüs", price: 170, sprite: CACTUS },
  { id: "turtle", name: "Kaplumbağa", price: 175, sprite: TURTLE, face: [[2, 7]] },
  { id: "gem", name: "Elmas", price: 180, sprite: GEM },
  { id: "panda", name: "Panda", price: 190, sprite: PANDA, happy: PANDA_HAPPY },
  { id: "rainbow", name: "Gökkuşağı", price: 200, sprite: STICKER_SPRITES.rainbow },
  { id: "fox", name: "Tilki", price: 210, sprite: FOX, face: true },
  { id: "octopus", name: "Ahtapot", price: 220, sprite: OCTOPUS, face: true },
  { id: "koala", name: "Koala", price: 240, sprite: KOALA, face: true },
  { id: "shiba", name: "Shiba", price: 260, sprite: SHIBA, face: true },
  // premium pieces: open after watching this many rewarded ads
  { id: "rainbowheart", name: "Gökkuşağı Kalp", price: 0, ads: 1, sprite: RAINBOW_HEART },
  { id: "goldbunny", name: "Altın Tavşan", price: 0, ads: 1, sprite: recolor(BUNNY, { w: "y", p: "a" }), face: true },
  { id: "angelheart", name: "Melek Kalp", price: 0, ads: 1, sprite: ANGEL_HEART },
  { id: "cottoncandy", name: "Pamuk Şeker", price: 0, ads: 1, sprite: COTTON_CANDY, face: true },
  { id: "crystalcat", name: "Kristal Kedi", price: 0, ads: 2, sprite: recolor(CAT, { l: "b", p: "w" }), face: true },
  { id: "unicorn", name: "Tek Boynuzlu At", price: 0, ads: 2, sprite: UNICORN, face: [[8, 7]] },
  { id: "mermaid", name: "Deniz Kızı", price: 0, ads: 2, sprite: MERMAID_TAIL, face: true },
  { id: "starwhale", name: "Yıldız Balina", price: 0, ads: 2, sprite: STAR_WHALE, face: [[12, 9]] },
  { id: "astrobunny", name: "Astronot Tavşan", price: 0, ads: 2, sprite: ASTRO_BUNNY, face: true },
  { id: "dragon", name: "Bebek Ejderha", price: 0, ads: 3, sprite: BABY_DRAGON, face: true },
  { id: "fairy", name: "Ay Perisi", price: 0, ads: 3, sprite: FAIRY, face: true },
  { id: "pinkteddy", name: "Pembe Ayıcık", price: 0, ads: 3, sprite: recolor(TEDDY, { k: "p", c: "w", p: "P" }), face: true },
  { id: "moonfox", name: "Ay Tilkisi", price: 0, ads: 3, sprite: MOON_FOX, face: true },
  { id: "phoenix", name: "Anka Kuşu", price: 0, ads: 3, sprite: PHOENIX, face: true },
];

/** Finds a piece by id, including the bot's pieces ("bot-N"). */
export function findPiece(id) {
  const m = /^bot-(\d+)$/.exec(id || "");
  return m ? botPiece(+m[1]) : PIECES.find((p) => p.id === id);
}

// =====================================================================
// Happy faces: when a piece is placed right it closes its eyes in a smile (^ ^) and blushes.
// The eyes are found in the drawing itself (a matching pair of small dark spots inside the shape),
// so every piece with a face gets one, the bot's pieces too. Pieces without a face return null.
// =====================================================================
const EYE_KEYS = new Set(["o", "n"]);
const happyCache = new WeakMap();

export function happyFace(sprite, face = true) {
  if (!face) return null;
  if (happyCache.has(sprite)) return happyCache.get(sprite);
  const { w, h } = sprite, px = sprite.px.slice();
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : px[y * w + x]);
  const inner = (x, y) => EYE_KEYS.has(at(x, y)) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => at(x + dx, y + dy));
  // small dark spots inside the shape
  const seen = new Set(), spots = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (seen.has(y * w + x) || !inner(x, y)) continue;
      const cells = [], todo = [[x, y]];
      seen.add(y * w + x);
      while (todo.length) {
        const [cx, cy] = todo.pop();
        cells.push([cx, cy]);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (!seen.has(ny * w + nx) && inner(nx, ny) && at(nx, ny) === at(x, y)) {
            seen.add(ny * w + nx);
            todo.push([nx, ny]);
          }
        }
      }
      const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
      const box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), cells, key: at(x, y) };
      if (box.x1 - box.x0 < 2 && box.y1 - box.y0 < 2 && cells.length === (box.x1 - box.x0 + 1) * (box.y1 - box.y0 + 1)) spots.push(box);
    }
  // the eyes: given spots (side views have one eye), or pairs of same-shaped spots side by side, top first
  let tries;
  if (Array.isArray(face)) {
    const eyes = face.map(([x, y]) => spots.find((b) => b.cells.some(([cx, cy]) => cx === x && cy === y)));
    tries = eyes.every(Boolean) ? [eyes] : [];
  } else {
    tries = [];
    for (let a = 0; a < spots.length; a++)
      for (let b = a + 1; b < spots.length; b++) {
        const [L, R] = spots[a].x0 < spots[b].x0 ? [spots[a], spots[b]] : [spots[b], spots[a]];
        const same = L.y0 === R.y0 && L.y1 === R.y1 && L.x1 - L.x0 === R.x1 - R.x0 && L.key === R.key;
        if (same && R.x0 - L.x1 >= 3 && L.y0 <= h * 0.75) tries.push([L, R]);
      }
    tries.sort((p, q) => p[0].y0 - q[0].y0);
  }
  for (const eyes of tries) {
    const out = closeEyes(sprite, eyes);
    if (out) {
      happyCache.set(sprite, out);
      return out;
    }
  }
  happyCache.set(sprite, null);
  return null;
}

/** Turns the given eyes into smiling closed eyes with a blush; null if they do not fit the drawing. */
function closeEyes(sprite, eyes) {
  const { w, h } = sprite, px = sprite.px.slice();
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : px[y * w + x]);
  for (const eye of eyes) {
    // the colour around the eye
    const count = {};
    for (let y = eye.y0 - 1; y <= eye.y1 + 1; y++)
      for (let x = eye.x0 - 1; x <= eye.x1 + 1; x++) {
        const k = at(x, y);
        if (k && !EYE_KEYS.has(k)) count[k] = (count[k] || 0) + 1;
      }
    const fill = Object.keys(count).sort((p, q) => count[q] - count[p])[0];
    if (!fill) return null;
    for (const [x, y] of eye.cells) px[y * w + x] = fill;
    // a smiling closed eye: ^ over the eye's place
    const arch = [[eye.x0 - 1, eye.y0 + 1], ...Array.from({ length: eye.x1 - eye.x0 + 1 }, (_, k) => [eye.x0 + k, eye.y0]), [eye.x1 + 1, eye.y0 + 1]];
    if (arch.some(([x, y]) => !at(x, y) || (at(x, y) === "o" && !eye.cells.some(([cx, cy]) => cx === x && cy === y)))) return null;
    for (const [x, y] of arch) px[y * w + x] = eye.key;
    // a little blush under the outer end of the eye, only on plain skin
    const by = eye.y0 + 2, blush = ["p", "8", "P", "q", "r", "s", "9"].includes(fill) ? "P" : "p";
    const sides = eyes.length === 1 ? [eye.x0 - 1, eye.x1 + 1] : [eye === eyes[0] ? eye.x0 - 1 : eye.x1 + 1];
    const side = sides.find((x) => at(x, by) === fill);
    if (side !== undefined && fill !== "P" && fill !== "r") px[by * w + side] = blush;
  }
  return { w, h, px };
}

/** The piece's smiling face: drawn by hand (happy), found in the drawing (face), or null for faceless pieces. */
export function happyOf(piece) {
  return piece.happy || (piece.face ? happyFace(piece.sprite, piece.face) : null);
}
