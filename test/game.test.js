import test from "node:test";
import assert from "node:assert/strict";
import { countSolutions, groups, isValidPlacement, logicScore, makePuzzle, peers } from "../src/sudoku.js";
import {
  LEVEL_COUNT, WORLDS, isUnlocked, levelPuzzle, newSave, recordWin, spendHint, starsFor,
  stickersUnlocked, HINT_COST,
} from "../src/levels.js";

function isSolved(grid, size) {
  return groups(size).every((g) => new Set(g.cells.map((i) => grid[i])).size === size && g.cells.every((i) => grid[i]));
}

test("peers: each cell has the right number of peers", () => {
  assert.equal(peers(4)[0].length, 7); // 3 row + 3 col + 1 extra box
  assert.equal(peers(6)[0].length, 12); // 5 + 5 + 2
  assert.equal(peers(8)[0].length, 17); // 7 row + 7 column + 3 more in the 2x4 box
  assert.equal(peers(9)[0].length, 20);
});

test("every level is a valid puzzle with exactly one solution", () => {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const p = levelPuzzle(level);
    const n = p.size * p.size;
    assert.equal(p.puzzle.length, n);
    assert.ok(isSolved(p.solution, p.size), `level ${level} solution invalid`);
    p.puzzle.forEach((v, i) => v && assert.equal(v, p.solution[i]));
    assert.equal(countSolutions(p.puzzle, p.size, 2), 1, `level ${level} not unique`);
    const givens = p.puzzle.filter(Boolean).length;
    assert.ok(givens < n, "has something to solve");
    const s = logicScore(p.puzzle, p.solution, p.size);
    assert.equal(s.guesses, 0, `level ${level} needs a guess`);
    assert.equal(s.score, p.score, `level ${level}: stored score is stale`);
    p.sparkles.forEach((i) => assert.equal(p.puzzle[i], 0));
  }
});

test("generation is deterministic", () => {
  const a = makePuzzle(6, 16, 42), b = makePuzzle(6, 16, 42);
  assert.deepEqual(a.puzzle, b.puzzle);
});

test("boards grow 4x4 to 9x9 and get harder within each size", () => {
  const sizes = [...Array(LEVEL_COUNT)].map((_, i) => levelPuzzle(i + 1).size);
  for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i] >= sizes[i - 1], `size drops at level ${i + 1}`);
  assert.deepEqual(WORLDS.map((w) => w.size), [4, 6, 8, 9]);
  for (const w of WORLDS)
    for (let l = w.from + 1; l <= w.to; l++)
      assert.ok(levelPuzzle(l).score >= levelPuzzle(l - 1).score, `${w.name} gets easier at level ${l}`);
});

test("isValidPlacement checks row, column and box", () => {
  const g = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.equal(isValidPlacement(g, 4, 3, 1), false); // same row
  assert.equal(isValidPlacement(g, 4, 12, 1), false); // same column
  assert.equal(isValidPlacement(g, 4, 5, 1), false); // same box
  assert.equal(isValidPlacement(g, 4, 10, 1), true);
});

test("stars, unlocking and coins", () => {
  assert.deepEqual([0, 1, 2, 5].map(starsFor), [3, 2, 1, 1]);
  const s = newSave();
  assert.ok(isUnlocked(s, 1) && !isUnlocked(s, 2));
  const r = recordWin(s, 1, { mistakes: 1, sparkles: 1 });
  assert.deepEqual(r, { stars: 2, coins: 25, firstClear: true, newSticker: null });
  assert.ok(isUnlocked(s, 2));
  recordWin(s, 1, { mistakes: 0, sparkles: 0 }); // replay keeps best stars
  assert.equal(s.stars[1], 3);
  recordWin(s, 2, { mistakes: 0, sparkles: 0 });
  assert.equal(recordWin(s, 3, { mistakes: 0, sparkles: 0 }).newSticker, "bunny");
  assert.equal(stickersUnlocked(30).length, 10);
});

test("hints cost coins", () => {
  const s = newSave();
  assert.equal(spendHint(s), false);
  s.coins = HINT_COST;
  assert.equal(spendHint(s), true);
  assert.equal(s.coins, 0);
});

test("pieces: free ones select, paid ones cost coins once", async () => {
  const { choosePiece, newSave } = await import("../src/levels.js");
  const s = newSave();
  const heart = { id: "heart", price: 25 }, star = { id: "star", price: 0 };
  assert.equal(choosePiece(s, star), "selected");
  assert.equal(s.piece, "star");
  assert.equal(choosePiece(s, heart), "poor");
  assert.equal(s.piece, "star");
  s.coins = 30;
  assert.equal(choosePiece(s, heart), "bought");
  assert.deepEqual([s.coins, s.piece], [5, "heart"]);
  assert.equal(choosePiece(s, heart), "selected");
  assert.equal(s.coins, 5);
});
