// Runs the level bot off the main thread so the game stays smooth while a new level is made.
import { makeBotRegion, makeBotSudoku } from "./bot.js";

self.onmessage = ({ data: { id, mode, k } }) => {
  const data = mode === "sudoku" ? makeBotSudoku(k) : makeBotRegion(k);
  self.postMessage({ id, data });
};
