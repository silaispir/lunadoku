// "Ay Botu": the level bot. The first 500 levels of each mode are made ahead of time by the same
// generators (tools/gen-sudoku.mjs, tools/gen-regions.mjs); after those the bot makes every new
// level on the player's device, in a worker (bot-worker.js), so the game never runs out.
// Bot levels are deterministic: level N is the same board for everyone, so scores stay fair.
// Pure, no DOM.
import { countSolutions, logicScore, makePuzzle } from "./sudoku.js";
import { makeBigRegionPuzzle, searchEffort } from "./regions.js";

// Each bot "wave" is 10 levels: board sizes rotate and clues get fewer inside the wave.
const SUDOKU_SIZES = [9, 9, 10, 9, 12, 9, 8, 10, 9, 12];
const SUDOKU_GIVENS = { 8: [30, 20], 9: [36, 24], 10: [48, 35], 12: [78, 62] };
// Ay Bölgeleri boards stay at sizes a phone can make quickly (the next one is made while you play).
const REGION_SIZES = [9, 8, 9, 10, 9, 9, 8, 10, 9, 10];

/** Board size and target clue count of the k-th bot sudoku level (k = 0 is the first one after the made-ahead levels). */
export function botSudokuSpec(k) {
  const size = SUDOKU_SIZES[k % SUDOKU_SIZES.length];
  const [hi, lo] = SUDOKU_GIVENS[size];
  const step = (k % 10) / 9; // easy at the start of a wave, hard at the end
  return { size, givens: Math.round(hi - step * (hi - lo)) };
}

export function botRegionSize(k) {
  return REGION_SIZES[k % REGION_SIZES.length];
}

/** A sudoku with exactly one solution that a person can solve without guessing. */
export function makeBotSudoku(k) {
  const { size, givens } = botSudokuSpec(k);
  for (let t = 0; ; t++) {
    const g = givens + Math.floor(t / 3); // if a seed run is unlucky, allow a few more clues
    const p = makePuzzle(size, Math.min(g, size * size - 1), 500009 + k * 7919 + t * 104729);
    if (countSolutions(p.puzzle, size, 2) !== 1) continue;
    const s = logicScore(p.puzzle, p.solution, size);
    if (s.guesses > 0) continue;
    const enc = (cells) => cells.map((v) => v.toString(36)).join("");
    return { size, puzzle: enc(p.puzzle), solution: enc(p.solution), score: s.score };
  }
}

/** An Ay Bölgeleri board with exactly one solution. */
export function makeBotRegion(k) {
  const n = botRegionSize(k);
  for (let t = 0; ; t++) {
    try {
      const seed = 700001 + k * 7919 + t * 104729;
      // the repairing generator makes 8x8 and 9x9 boards in a few milliseconds
      const p = makeBigRegionPuzzle(n, seed);
      return { n, regions: p.regions.map((g) => g.toString(36)).join(""), solution: p.solution, difficulty: searchEffort(n, p.regions) };
    } catch {
      /* no unique board from this seed, try the next */
    }
  }
}
