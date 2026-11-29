// Level table, scoring and save-game rules. Pure, no DOM.
import { makePuzzle } from "./sudoku.js";

export const LEVEL_COUNT = 30;
export const MAX_LIVES = 3;
export const HINT_COST = 15;

export const WORLDS = [
  { name: "Pembe Bulutlar", size: 4, from: 1, to: 8 },
  { name: "Ay Bahçesi", size: 6, from: 9, to: 20 },
  { name: "Yıldız Sarayı", size: 9, from: 21, to: 30 },
];

export function worldOf(level) {
  return WORLDS.find((w) => level >= w.from && level <= w.to);
}

/** Clues shrink across each world: easy start, harder end. */
export function givensFor(level) {
  const w = worldOf(level);
  const t = (level - w.from) / Math.max(1, w.to - w.from);
  const [hi, lo] = { 4: [10, 5], 6: [22, 13], 9: [40, 27] }[w.size];
  return Math.round(hi - (hi - lo) * t);
}

/** Cells that pay bonus coins when filled correctly ("parıltı" cells). */
function sparkleCells(puzzle, level) {
  const empty = [...puzzle.keys()].filter((i) => !puzzle[i]);
  const n = Math.min(empty.length, 1 + Math.floor(level / 10));
  const out = [];
  for (let k = 0; k < n; k++) out.push(empty[(level * 7 + k * 13) % empty.length]);
  return [...new Set(out)];
}

const cache = new Map();
export function levelPuzzle(level) {
  if (!cache.has(level)) {
    const { size } = worldOf(level);
    const p = makePuzzle(size, givensFor(level), 1000 + level * 7919);
    cache.set(level, { level, ...p, sparkles: sparkleCells(p.puzzle, level) });
  }
  return cache.get(level);
}

export function starsFor(mistakes) {
  return Math.max(1, 3 - mistakes);
}

/** Coins for a win. Hints are paid for when used, so they are not deducted here. */
export function coinsFor({ stars, sparkles = 0 }) {
  return 10 + stars * 5 + sparkles * 5;
}

// --- stickers: one unlocks every 3 cleared levels
export const STICKERS = [
  "bunny", "strawberry", "cupcake", "mushroom", "rainbow", "crystal", "bow", "teacup", "cloudpal", "moonbunny",
];
export const STICKER_NAMES = {
  bunny: "Pofuduk Tavşan", strawberry: "Çilek", cupcake: "Kek", mushroom: "Mantar", rainbow: "Gökkuşağı",
  crystal: "Kristal Küre", bow: "Kurdele", teacup: "Çay Fincanı", cloudpal: "Bulut Dostu", moonbunny: "Ay Tavşanı",
};

export function stickersUnlocked(cleared) {
  return STICKERS.slice(0, Math.floor(cleared / 3));
}

// --- save game
export function newSave() {
  return { version: 1, stars: {}, rstars: {}, coins: 0, sound: true, numbers: false, pieces: ["bunny", "star"], piece: "bunny" };
}

/** Levels cleared across both modes (stickers count both). */
export function clearedCount(save) {
  return Object.keys(save.stars).length + Object.keys(save.rstars || {}).length;
}

export function isUnlocked(save, level) {
  return level === 1 || save.stars[level - 1] > 0;
}

/** Applies a win; returns what changed so the UI can celebrate it. */
export function recordWin(save, level, { mistakes, sparkles }, key = "stars") {
  const stars = starsFor(mistakes);
  const before = stickersUnlocked(clearedCount(save));
  save[key] ??= {};
  const best = Math.max(save[key][level] || 0, stars);
  const firstClear = !save[key][level];
  save[key][level] = best;
  const coins = coinsFor({ stars, sparkles });
  save.coins += coins;
  const after = stickersUnlocked(clearedCount(save));
  return { stars, coins, firstClear, newSticker: after.length > before.length ? after[after.length - 1] : null };
}

export function spendHint(save) {
  if (save.coins < HINT_COST) return false;
  save.coins -= HINT_COST;
  return true;
}

// --- pieces for Ay Bölgeleri: free ones are owned from the start, the rest are bought with coins
export function ownsPiece(save, piece) {
  return piece.price === 0 || (save.pieces || []).includes(piece.id);
}

/** Buy (if needed) and select a piece. Returns "selected" | "bought" | "poor". */
export function choosePiece(save, piece) {
  if (!ownsPiece(save, piece)) {
    if (save.coins < piece.price) return "poor";
    save.coins -= piece.price;
    save.pieces = [...(save.pieces || []), piece.id];
    save.piece = piece.id;
    return "bought";
  }
  save.piece = piece.id;
  return "selected";
}
