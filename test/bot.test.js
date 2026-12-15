import test from "node:test";
import assert from "node:assert/strict";
import { countSolutions, groups, logicScore } from "../src/sudoku.js";
import { countRegionSolutions } from "../src/regions.js";
import { botRegionSize, botSudokuSpec, makeBotRegion, makeBotSudoku } from "../src/bot.js";
import { LEVEL_COUNT, boardSize, isBotLevel, levelPuzzle, newSave, scoreOf, worldOf, ownsPiece, choosePiece } from "../src/levels.js";
import { BOT_GIFT_EVERY, BOT_GIFT_FROM, PIECES, botPiece, botPiecesFor, findPiece } from "../src/sprites.js";

const dec = (s) => [...s].map((ch) => parseInt(ch, 36));

test("bot sudoku levels have one solution, need no guessing and are the same every time", () => {
  for (let k = 0; k < 12; k++) {
    const d = makeBotSudoku(k);
    assert.equal(d.size, botSudokuSpec(k).size);
    const puzzle = dec(d.puzzle), solution = dec(d.solution);
    assert.equal(countSolutions(puzzle, d.size, 2), 1, `bot level ${k} not unique`);
    assert.equal(logicScore(puzzle, solution, d.size).guesses, 0, `bot level ${k} needs a guess`);
    for (const g of groups(d.size)) assert.equal(new Set(g.cells.map((i) => solution[i])).size, d.size);
    puzzle.forEach((v, i) => v && assert.equal(v, solution[i]));
  }
  assert.deepEqual(makeBotSudoku(3), makeBotSudoku(3));
});

test("bot Ay Bölgeleri levels have one solution and are the same every time", () => {
  for (let k = 0; k < 12; k++) {
    const d = makeBotRegion(k), regions = dec(d.regions);
    assert.equal(d.n, botRegionSize(k));
    assert.equal(new Set(regions).size, d.n);
    assert.equal(countRegionSolutions(d.n, regions, 2), 1, `bot level ${k} not unique`);
  }
  assert.deepEqual(makeBotRegion(5), makeBotRegion(5));
});

test("levels after the made-ahead ones are bot levels and still score points", () => {
  const level = LEVEL_COUNT + 1;
  assert.ok(isBotLevel(level) && !isBotLevel(LEVEL_COUNT));
  assert.equal(worldOf(level).bot, true);
  const p = levelPuzzle(level, makeBotSudoku(0));
  assert.equal(p.size, botSudokuSpec(0).size);
  assert.throws(() => levelPuzzle(LEVEL_COUNT + 50), /bot/);
  const s = newSave();
  s.stars[level] = 3;
  assert.equal(boardSize("stars", level), botSudokuSpec(0).size);
  assert.equal(scoreOf(s), 3 * 10 * botSudokuSpec(0).size);
});

test("the bot makes a new gift piece every 20 levels, each one different", () => {
  const names = new Set(), ids = new Set();
  for (let k = 0; k < 300; k++) {
    const p = botPiece(k);
    assert.equal(p.unlock, BOT_GIFT_FROM + k * BOT_GIFT_EVERY);
    assert.equal(p.sprite.px.length, 256);
    names.add(p.name);
    ids.add(p.id);
  }
  assert.equal(names.size, 300, "no repeated names");
  assert.equal(ids.size, 300);
  for (const p of PIECES) assert.ok(!ids.has(p.id), "bot ids never clash with hand-made pieces");
  assert.equal(findPiece("bot-7"), botPiece(7));
  // they come after the last hand-made gift and open by clearing levels
  const lastGift = Math.max(...PIECES.filter((p) => p.unlock).map((p) => p.unlock));
  assert.ok(BOT_GIFT_FROM > lastGift);
  assert.equal(botPiecesFor(0, 3).length, 3);
  assert.equal(botPiecesFor(BOT_GIFT_FROM + 2 * BOT_GIFT_EVERY, 3).length, 6);
  const s = newSave(), first = botPiece(0);
  assert.equal(choosePiece(s, first), "locked");
  for (let l = 1; l <= BOT_GIFT_FROM; l++) s.stars[l] = 1;
  assert.equal(ownsPiece(s, first), true);
  assert.equal(choosePiece(s, first), "selected");
});
