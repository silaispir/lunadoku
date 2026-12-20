import test from "node:test";
import assert from "node:assert/strict";
import { countSolutions, groups, isValidPlacement, logicScore, makePuzzle, peers } from "../src/sudoku.js";
import {
  LEVEL_COUNT, WORLDS, isUnlocked, levelPuzzle, newSave, recordWin, spendHint, starsFor,
  stickersUnlocked, HINT_PACKS, START_HINTS, buyHints, scoreOf, MAX_SCORE, choosePiece, ownsPiece,
} from "../src/levels.js";
import { PIECES } from "../src/sprites.js";

function isSolved(grid, size) {
  return groups(size).every((g) => new Set(g.cells.map((i) => grid[i])).size === size && g.cells.every((i) => grid[i]));
}

test("peers: each cell has the right number of peers", () => {
  assert.equal(peers(4)[0].length, 7); // 3 row + 3 col + 1 extra box
  assert.equal(peers(6)[0].length, 12); // 5 + 5 + 2
  assert.equal(peers(8)[0].length, 17); // 7 row + 7 column + 3 more in the 2x4 box
  assert.equal(peers(9)[0].length, 20);
  assert.equal(peers(10)[0].length, 9 + 9 + 4); // 2x5 box adds 4 more
  assert.equal(peers(12)[0].length, 11 + 11 + 6); // 3x4 box adds 6 more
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

test("boards grow 4x4 to 12x12 and get harder within each size", () => {
  const sizes = [...Array(LEVEL_COUNT)].map((_, i) => levelPuzzle(i + 1).size);
  for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i] >= sizes[i - 1], `size drops at level ${i + 1}`);
  assert.deepEqual(WORLDS.map((w) => w.size), [4, 6, 8, 9, 10, 12]);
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

test("hints come from a stock and are bought with coins when it runs out", () => {
  const s = newSave();
  assert.equal(s.hints, START_HINTS);
  for (let k = 0; k < START_HINTS; k++) assert.equal(spendHint(s), true);
  assert.equal(spendHint(s), false);
  const one = HINT_PACKS.find((p) => p.hints === 1);
  assert.ok(one.price <= 10, "a single hint is cheap");
  assert.equal(buyHints(s, one), false); // no coins yet
  s.coins = 25;
  assert.equal(buyHints(s, one), true);
  assert.deepEqual([s.coins, s.hints], [25 - one.price, 1]);
  assert.equal(spendHint(s), true);
});

test("500 sudoku levels", () => {
  assert.equal(LEVEL_COUNT, 500);
});

test("there is a symbol and a name for every value on the biggest board", async () => {
  const { SYMBOLS, SYMBOL_NAMES } = await import("../src/sprites.js");
  const biggest = Math.max(...WORLDS.map((w) => w.size));
  assert.ok(SYMBOLS.length >= biggest && SYMBOL_NAMES.length >= biggest);
});

test("gift pieces keep coming all the way to the last level", async () => {
  const { R_LEVEL_COUNT } = await import("../src/regions.js");
  const gifts = PIECES.filter((p) => p.unlock).map((p) => p.unlock);
  assert.ok(gifts.length >= 28, "many gift pieces");
  for (let i = 1; i < gifts.length; i++) assert.ok(gifts[i] > gifts[i - 1], "gifts listed in unlock order");
  assert.ok(Math.max(...gifts) <= LEVEL_COUNT + R_LEVEL_COUNT, "every gift can be earned");
  const prices = PIECES.filter((p) => p.price).map((p) => p.price);
  for (let i = 1; i < prices.length; i++) assert.ok(prices[i] >= prices[i - 1], "shop sorted by price");
});

test("score: stars weighted by board size, capped by MAX_SCORE", async () => {
  const s = newSave();
  assert.equal(scoreOf(s), 0);
  s.stars[1] = 3; // a 4x4 level
  s.rstars[1] = 2; // a 5x5 level
  assert.equal(scoreOf(s), 3 * 4 * 10 + 2 * 5 * 10);
  const { R_LEVEL_COUNT } = await import("../src/regions.js");
  for (let l = 1; l <= LEVEL_COUNT; l++) s.stars[l] = 3;
  for (let l = 1; l <= R_LEVEL_COUNT; l++) s.rstars[l] = 3;
  assert.equal(scoreOf(s), MAX_SCORE);
});

test("some pieces unlock by clearing levels, not with coins", () => {
  const lvl = PIECES.filter((p) => p.unlock);
  assert.ok(lvl.length >= 5 && PIECES.length >= 80);
  const moon = PIECES.find((p) => p.id === "moon");
  const s = newSave();
  s.coins = 999;
  assert.equal(ownsPiece(s, moon), false);
  assert.equal(choosePiece(s, moon), "locked");
  assert.equal(s.coins, 999);
  for (let l = 1; l <= moon.unlock; l++) s.stars[l] = 1;
  assert.equal(ownsPiece(s, moon), true);
  assert.equal(choosePiece(s, moon), "selected");
  assert.equal(s.coins, 999);
  const ids = PIECES.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, "piece ids are unique");
  for (const p of PIECES) assert.equal(p.sprite.px.length, p.sprite.w * p.sprite.h);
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

test("premium pieces open after watching their rewarded ads, never with coins", async () => {
  const { addAdView, adViews } = await import("../src/levels.js");
  const ads = PIECES.filter((p) => p.ads);
  assert.ok(ads.length >= 14, "several premium pieces");
  const two = ads.find((p) => p.ads === 2);
  const s = newSave();
  s.coins = 9999;
  assert.equal(ownsPiece(s, two), false);
  assert.equal(choosePiece(s, two), "ads");
  assert.equal(s.coins, 9999);
  assert.equal(addAdView(s, two), false);
  assert.equal(adViews(s, two), 1);
  assert.equal(addAdView(s, two), true);
  assert.equal(ownsPiece(s, two), true);
  assert.equal(addAdView(s, two), false, "no extra views once open");
  assert.equal(choosePiece(s, two), "selected");
  assert.equal(s.coins, 9999);
});

test("numbers are on by default, and a player who turns them off keeps that", async () => {
  const { newSave, setNumbers, upgradeSave } = await import("../src/levels.js");
  assert.equal(newSave().numbers, true);
  // an older save made when numbers were off by default
  assert.equal(upgradeSave({ ...newSave(), numbers: false, numbersPicked: undefined }).numbers, true);
  const s = newSave();
  setNumbers(s, false);
  assert.equal(upgradeSave(JSON.parse(JSON.stringify(s))).numbers, false);
});

test("pieces with a face smile when placed right: closed happy eyes, nothing else moves", async () => {
  const { PIECES, botPiece, happyFace } = await import("../src/sprites.js");
  const faces = PIECES.filter((p) => p.face);
  assert.ok(faces.length >= 30, "most animal pieces have a face");
  for (const p of faces) {
    const h = happyFace(p.sprite, p.face);
    assert.ok(h, `${p.id} gets a happy face`);
    assert.equal(h.px.length, p.sprite.px.length);
    const changed = h.px.filter((k, i) => k !== p.sprite.px[i]).length;
    assert.ok(changed >= 2 && changed <= 14, `${p.id}: only the eyes and cheeks change (${changed} pixels)`);
    // the silhouette stays the same, so the piece does not jump
    h.px.forEach((k, i) => assert.equal(!k, !p.sprite.px[i]));
  }
  assert.equal(happyFace(PIECES.find((p) => p.id === "star").sprite, undefined), null);
  // the panda and the night cat have hand-drawn smiles of the same size as their usual face
  const { happyOf } = await import("../src/sprites.js");
  for (const id of ["panda", "nightcat"]) {
    const p = PIECES.find((q) => q.id === id), h = happyOf(p);
    assert.ok(h && h !== p.sprite, `${id} smiles`);
    assert.equal(h.px.length, p.sprite.px.length);
    h.px.forEach((k, i) => assert.equal(!k, !p.sprite.px[i]));
  }
  assert.equal(happyOf(PIECES.find((p) => p.id === "star")), null);
  // the bot's animals smile too
  const botAnimal = [...Array(60)].map((_, k) => botPiece(k)).find((p) => p.face && happyFace(p.sprite, p.face));
  assert.ok(botAnimal);
});
