// Level table, scoring and save-game rules. Pure, no DOM.
// Sudoku levels are generated ahead of time by tools/gen-sudoku.mjs into sudoku-data.js:
// boards grow 4x4 -> 6x6 -> 8x8 -> 9x9 -> 10x10 -> 12x12 and, within each size, get harder (logicScore).
import { SUDOKU_LEVELS } from "./sudoku-data.js";
import { R_LEVELS } from "./regions-data.js";
import { botRegionSize, botSudokuSpec } from "./bot.js";

export const LEVEL_COUNT = SUDOKU_LEVELS.length;
export const MAX_LIVES = 3;
export const START_HINTS = 3;
/** Hints come from a stock; when it runs out more are bought with coins. */
export const HINT_PACKS = [
  { id: "one", hints: 1, price: 10 },
  { id: "five", hints: 5, price: 40 },
];

export const WORLDS = [
  { name: "Pembe Bulutlar", size: 4 },
  { name: "Ay Bahçesi", size: 6 },
  { name: "Bulut Kulesi", size: 8 },
  { name: "Yıldız Sarayı", size: 9 },
  { name: "Kuyruklu Yıldız Yolu", size: 10 },
  { name: "Gökada Tahtı", size: 12 },
].map((w) => {
  const levels = SUDOKU_LEVELS.map((l, i) => (l.size === w.size ? i + 1 : 0)).filter(Boolean);
  return { ...w, from: Math.min(...levels), to: Math.max(...levels) };
});

/** Levels after the made-ahead ones come from the level bot and never run out. */
export const BOT_WORLD = { name: "Ay Botu Dünyası", bot: true };
export const isBotLevel = (level) => level > LEVEL_COUNT;

export function worldOf(level) {
  if (isBotLevel(level)) return { ...BOT_WORLD, size: botSudokuSpec(level - LEVEL_COUNT - 1).size, from: LEVEL_COUNT + 1, to: Infinity };
  return WORLDS.find((w) => level >= w.from && level <= w.to);
}

/** Cells that pay bonus coins when filled correctly ("parıltı" cells). */
function sparkleCells(puzzle, level) {
  const empty = [...puzzle.keys()].filter((i) => !puzzle[i]);
  // one more every 25 levels, at most 6, so long games do not turn the whole board into sparkles
  const n = Math.min(empty.length, 6, 1 + Math.floor(level / 25));
  const out = [];
  for (let k = 0; k < n; k++) out.push(empty[(level * 7 + k * 13) % empty.length]);
  return [...new Set(out)];
}

const cache = new Map();
/** Level data; bot levels pass the board the bot made (see bot.js), made-ahead ones come from the table. */
export function levelPuzzle(level, botData = null) {
  if (!cache.has(level)) {
    const d = botData || SUDOKU_LEVELS[level - 1];
    if (!d) throw new Error(`level ${level} needs the bot's board`);
    // one base-36 character per cell, so 10..12 are stored as "a".."c"
    const dec = (s) => [...s].map((ch) => parseInt(ch, 36));
    const p = { size: d.size, puzzle: dec(d.puzzle), solution: dec(d.solution), score: d.score };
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
  return {
    version: 1, stars: {}, rstars: {}, coins: 0, hints: START_HINTS, sound: true, numbers: true, numbersPicked: false,
    pieces: ["bunny", "star"], piece: "bunny", name: "", playerId: "", adViews: {},
  };
}

/** Brings an older save up to date: numbers are on unless the player turned them off themselves. */
export function upgradeSave(save) {
  if (!save.numbersPicked) save.numbers = true;
  return save;
}

/** The player's own choice for the "Rakamlar" switch; it is kept from then on. */
export function setNumbers(save, on) {
  save.numbers = on;
  save.numbersPicked = true;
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

/** Uses one hint from the stock. */
export function spendHint(save) {
  if (!(save.hints > 0)) return false;
  save.hints--;
  return true;
}

/** Buys a hint pack with coins. */
export function buyHints(save, pack) {
  if (save.coins < pack.price) return false;
  save.coins -= pack.price;
  save.hints = (save.hints || 0) + pack.hints;
  return true;
}

// --- leaderboard score: every star is worth 10 points per row of its board, so bigger boards count more
const SIZES = { stars: SUDOKU_LEVELS.map((l) => l.size), rstars: R_LEVELS.map((l) => l.n) };
/** Best score from the made-ahead levels; bot levels add more on top. */
export const MAX_SCORE = 3 * 10 * [...SIZES.stars, ...SIZES.rstars].reduce((a, b) => a + b, 0);
/** Highest score the leaderboard accepts: every made-ahead level plus 20000 bot levels at 3 stars on 12x12. */
export const SCORE_CAP = MAX_SCORE + 20000 * 3 * 10 * 12;

export function boardSize(key, level) {
  const made = SIZES[key][level - 1];
  if (made) return made;
  const k = level - SIZES[key].length - 1;
  if (k < 0) return 0;
  return key === "stars" ? botSudokuSpec(k).size : botRegionSize(k);
}

export function scoreOf(save) {
  let score = 0;
  for (const key of ["stars", "rstars"])
    for (const [level, stars] of Object.entries(save[key] || {})) score += boardSize(key, +level) * 10 * Math.min(3, stars);
  return score;
}

// --- pieces for Ay Bölgeleri: free ones are owned from the start, `unlock` ones open after
// that many cleared levels, `ads` ones after watching that many rewarded ads, and the rest
// are bought with coins
export function pieceUnlocked(save, piece) {
  return !piece.unlock || clearedCount(save) >= piece.unlock;
}

/** Rewarded ads watched so far for a piece. */
export function adViews(save, piece) {
  return (save.adViews || {})[piece.id] || 0;
}

export function ownsPiece(save, piece) {
  if (piece.unlock) return pieceUnlocked(save, piece);
  if (piece.ads) return adViews(save, piece) >= piece.ads;
  return piece.price === 0 || (save.pieces || []).includes(piece.id);
}

/** Counts one watched ad towards a piece; returns true when that opened it. */
export function addAdView(save, piece) {
  if (!piece.ads || ownsPiece(save, piece)) return false;
  save.adViews = { ...(save.adViews || {}), [piece.id]: adViews(save, piece) + 1 };
  return ownsPiece(save, piece);
}

/** Buy (if needed) and select a piece. Returns "selected" | "bought" | "poor" | "locked" | "ads". */
export function choosePiece(save, piece) {
  if (!pieceUnlocked(save, piece)) return "locked";
  if (piece.ads && !ownsPiece(save, piece)) return "ads";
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
