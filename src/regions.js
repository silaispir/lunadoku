// "Ay Bölgeleri": place one piece per row, column and coloured region; pieces may not touch,
// not even diagonally. Pure logic, no DOM. A board is { n, regions: number[n*n], solution: number[n] }
// where solution[r] is the column of the piece in row r.
//
// The 500 made-ahead levels are generated ahead of time by tools/gen-regions.mjs into regions-data.js:
// boards grow from 5x5 to 12x12 and, within each size, get harder (see searchEffort).
import { rng, shuffle } from "./sudoku.js";
import { R_LEVELS } from "./regions-data.js";

export const R_LEVEL_COUNT = R_LEVELS.length;
export const R_WORLDS = [
  { name: "Hilal Çayırı", size: 5 },
  { name: "Yarım Ay Gölü", size: 6 },
  { name: "Şişkin Ay Ormanı", size: 7 },
  { name: "Dolunay Tepesi", size: 8 },
  { name: "Yıldız Kalesi", size: 9 },
  { name: "Nebula Bahçesi", size: 10 },
  { name: "Gökada Sarayı", size: 11 },
  { name: "Süpernova Tacı", size: 12 },
].map((w) => {
  const levels = R_LEVELS.map((l, i) => (l.n === w.size ? i + 1 : 0)).filter(Boolean);
  return { ...w, from: Math.min(...levels), to: Math.max(...levels) };
});

export function rWorldOf(level) {
  if (level > R_LEVEL_COUNT) return { name: "Ay Botu Dünyası", bot: true, size: 0, from: R_LEVEL_COUNT + 1, to: Infinity };
  return R_WORLDS.find((w) => level >= w.from && level <= w.to);
}

/** Level data; bot levels pass the board the bot made (see bot.js). */
export function regionLevel(level, botData = null) {
  const d = botData || R_LEVELS[level - 1];
  if (!d) throw new Error(`level ${level} needs the bot's board`);
  return { level, n: d.n, regions: [...d.regions].map((ch) => parseInt(ch, 36)), solution: d.solution, difficulty: d.difficulty };
}

/** Random row->column placement where pieces in neighbouring rows are not adjacent. */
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

/** Grow n regions from the pieces by random flood fill. */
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

/** Row-by-row search. Returns { count (capped at limit), nodes visited }. */
function search(n, regions, limit) {
  const cols = [], usedCol = new Set(), usedReg = new Set();
  let count = 0, nodes = 0;
  const go = (r) => {
    nodes++;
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
  return { count, nodes };
}

export function countRegionSolutions(n, regions, limit = 2) {
  return search(n, regions, limit).count;
}

/**
 * Difficulty proxy: how much a full search has to explore to prove the solution is unique,
 * normalised by board size so 7x7 and 9x9 numbers are comparable within a size only.
 */
export function searchEffort(n, regions) {
  return search(n, regions, 2).nodes;
}

export function makeRegionPuzzle(n, seed, attempts = 20000) {
  const rand = rng(seed);
  for (let attempt = 0; attempt < attempts; attempt++) {
    const solution = placement(n, rand);
    const regions = growRegions(n, solution, rand);
    if (countRegionSolutions(n, regions, 2) === 1) return { n, regions, solution };
  }
  throw new Error(`no unique ${n}x${n} board for seed ${seed}`);
}

/** First solution that differs from `sol`, or null when `sol` is the only one. */
function otherSolution(n, regions, sol) {
  const cols = [], usedCol = new Set(), usedReg = new Set();
  let found = null;
  const go = (r) => {
    if (r === n) {
      if (cols.some((c, i) => c !== sol[i])) found = cols.slice();
      return;
    }
    for (let c = 0; c < n && !found; c++) {
      const g = regions[r * n + c];
      if (usedCol.has(c) || usedReg.has(g) || (r > 0 && Math.abs(cols[r - 1] - c) <= 1)) continue;
      cols.push(c); usedCol.add(c); usedReg.add(g);
      go(r + 1);
      cols.pop(); usedCol.delete(c); usedReg.delete(g);
    }
  };
  go(0);
  return found;
}

/** Is region g still connected if cell `skip` leaves it? */
function connectedWithout(n, regions, g, skip) {
  const cells = [];
  for (let i = 0; i < n * n; i++) if (regions[i] === g && i !== skip) cells.push(i);
  if (!cells.length) return false;
  const seen = new Set([cells[0]]), stack = [cells[0]];
  while (stack.length) {
    const i = stack.pop(), c = i % n;
    for (const j of [i - n, i + n, c > 0 ? i - 1 : -1, c < n - 1 ? i + 1 : -1])
      if (j >= 0 && j < n * n && j !== skip && regions[j] === g && !seen.has(j)) { seen.add(j); stack.push(j); }
  }
  return seen.size === cells.length;
}

/**
 * For big boards (10x10 and up) random regions almost never have a single solution, so this
 * grows regions and then repairs them: while another solution exists, one of its cells moves to a
 * neighbouring region. The intended solution stays valid because its cells never move.
 */
export function makeBigRegionPuzzle(n, seed, attempts = 200, repairs = 400) {
  const rand = rng(seed);
  for (let attempt = 0; attempt < attempts; attempt++) {
    const solution = placement(n, rand);
    const regions = growRegions(n, solution, rand);
    const fixed = new Set(solution.map((c, r) => r * n + c));
    for (let k = 0; k < repairs; k++) {
      const alt = otherSolution(n, regions, solution);
      if (!alt) return { n, regions, solution };
      const moves = [];
      alt.forEach((c, r) => {
        const i = r * n + c;
        if (fixed.has(i)) return;
        const y = r, x = c;
        for (const [yy, xx] of [[y - 1, x], [y + 1, x], [y, x - 1], [y, x + 1]]) {
          if (yy < 0 || xx < 0 || yy >= n || xx >= n) continue;
          const g = regions[yy * n + xx];
          if (g !== regions[i]) moves.push([i, g]);
        }
      });
      const ok = shuffle(moves, rand).find(([i]) => connectedWithout(n, regions, regions[i], i));
      if (!ok) break;
      regions[ok[0]] = ok[1];
    }
  }
  throw new Error(`no unique ${n}x${n} board for seed ${seed}`);
}

/** Cells a placed piece rules out: its row, column, region and 8 neighbours. */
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
