// "Ay Bölgeleri": place one moon per row, column and coloured region; moons may not touch,
// not even diagonally. Pure logic, no DOM. A board is { n, regions: number[n*n], solution: number[n] }
// where solution[r] is the column of the moon in row r.
import { rng, shuffle } from "./sudoku.js";

export const R_LEVEL_COUNT = 30;
export const R_WORLDS = [
  { name: "Hilal Çayırı", size: 5, from: 1, to: 10 },
  { name: "Yarım Ay Gölü", size: 6, from: 11, to: 20 },
  { name: "Dolunay Tepesi", size: 7, from: 21, to: 30 },
];

export function rWorldOf(level) {
  return R_WORLDS.find((w) => level >= w.from && level <= w.to);
}

/** Random row->column placement where moons in neighbouring rows are not adjacent. */
function placement(n, rand) {
  const cols = [];
  const used = new Set();
  const go = (r) => {
    if (r === n) return true;
    for (const c of shuffle([...Array(n).keys()], rand)) {
      if (used.has(c) || (r > 0 && Math.abs(cols[r - 1] - c) <= 1)) continue;
      cols.push(c);
      used.add(c);
      if (go(r + 1)) return true;
      cols.pop();
      used.delete(c);
    }
    return false;
  };
  go(0);
  return cols;
}

/** Grow n regions from the moons by random flood fill. */
function growRegions(n, cols, rand) {
  const reg = new Array(n * n).fill(-1);
  let frontier = cols.map((c, r) => {
    reg[r * n + c] = r;
    return r * n + c;
  });
  let left = n * n - n;
  while (left > 0) {
    const i = frontier[Math.floor(rand() * frontier.length)];
    const r = Math.floor(i / n), c = i % n;
    const nb = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]
      .filter(([y, x]) => y >= 0 && x >= 0 && y < n && x < n && reg[y * n + x] === -1);
    if (!nb.length) {
      frontier = frontier.filter((f) => f !== i);
      continue;
    }
    const [y, x] = nb[Math.floor(rand() * nb.length)];
    reg[y * n + x] = reg[i];
    frontier.push(y * n + x);
    left--;
  }
  return reg;
}

/** Count solutions up to `limit`. */
export function countRegionSolutions(n, regions, limit = 2) {
  const cols = [], usedCol = new Set(), usedReg = new Set();
  let count = 0;
  const go = (r) => {
    if (r === n) {
      count++;
      return;
    }
    for (let c = 0; c < n && count < limit; c++) {
      const g = regions[r * n + c];
      if (usedCol.has(c) || usedReg.has(g) || (r > 0 && Math.abs(cols[r - 1] - c) <= 1)) continue;
      cols.push(c); usedCol.add(c); usedReg.add(g);
      go(r + 1);
      cols.pop(); usedCol.delete(c); usedReg.delete(g);
    }
  };
  go(0);
  return count;
}

export function makeRegionPuzzle(n, seed) {
  const rand = rng(seed);
  for (let attempt = 0; attempt < 5000; attempt++) {
    const solution = placement(n, rand);
    const regions = growRegions(n, solution, rand);
    if (countRegionSolutions(n, regions, 2) === 1) return { n, regions, solution };
  }
  throw new Error(`no unique ${n}x${n} board for seed ${seed}`);
}

const cache = new Map();
export function regionLevel(level) {
  if (!cache.has(level)) cache.set(level, { level, ...makeRegionPuzzle(rWorldOf(level).size, 5000 + level * 104729) });
  return cache.get(level);
}

/** Cells a placed moon rules out: its row, column, region and 8 neighbours. */
export function blockedBy(n, regions, i) {
  const r = Math.floor(i / n), c = i % n, out = new Set();
  for (let j = 0; j < n * n; j++) {
    const y = Math.floor(j / n), x = j % n;
    if (j !== i && (y === r || x === c || regions[j] === regions[i] || (Math.abs(y - r) <= 1 && Math.abs(x - c) <= 1))) out.add(j);
  }
  return out;
}

export function isRegionUnlocked(save, level) {
  return level === 1 || (save.rstars || {})[level - 1] > 0;
}
