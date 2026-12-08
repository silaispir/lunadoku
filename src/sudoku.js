// Sudoku generation and solving for 4x4, 6x6, 8x8, 9x9, 10x10 and 12x12 boards. Pure, no DOM.
// A grid is a flat array of length size*size; 0 = empty, 1..size = symbol.

export const BOXES = { 4: [2, 2], 6: [2, 3], 8: [2, 4], 9: [3, 3], 10: [2, 5], 12: [3, 4] }; // [box rows, box cols]

export function rng(seed) {
  // mulberry32: small, fast, deterministic
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(arr, rand) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Indices of every cell sharing a row, column or box with each cell. */
const peerCache = new Map();
export function peers(size) {
  if (peerCache.has(size)) return peerCache.get(size);
  const [br, bc] = BOXES[size];
  const list = [];
  for (let i = 0; i < size * size; i++) {
    const r = Math.floor(i / size), c = i % size;
    const set = new Set();
    for (let k = 0; k < size; k++) {
      set.add(r * size + k);
      set.add(k * size + c);
    }
    const r0 = r - (r % br), c0 = c - (c % bc);
    for (let y = r0; y < r0 + br; y++) for (let x = c0; x < c0 + bc; x++) set.add(y * size + x);
    set.delete(i);
    list.push([...set]);
  }
  peerCache.set(size, list);
  return list;
}

/** The rows, columns and boxes as lists of cell indices. */
export function groups(size) {
  const [br, bc] = BOXES[size];
  const out = [];
  for (let r = 0; r < size; r++) out.push({ kind: "row", cells: [...Array(size)].map((_, c) => r * size + c) });
  for (let c = 0; c < size; c++) out.push({ kind: "col", cells: [...Array(size)].map((_, r) => r * size + c) });
  for (let r0 = 0; r0 < size; r0 += br)
    for (let c0 = 0; c0 < size; c0 += bc) {
      const cells = [];
      for (let y = r0; y < r0 + br; y++) for (let x = c0; x < c0 + bc; x++) cells.push(y * size + x);
      out.push({ kind: "box", cells });
    }
  return out;
}

function candidates(grid, size, i) {
  const used = new Set(peers(size)[i].map((p) => grid[p]));
  const out = [];
  for (let v = 1; v <= size; v++) if (!used.has(v)) out.push(v);
  return out;
}

/** Count solutions up to `limit` (backtracking, most-constrained cell first). */
export function countSolutions(grid, size, limit = 2) {
  const g = grid.slice();
  let count = 0;
  const solve = () => {
    let best = -1, bestCands = null;
    for (let i = 0; i < g.length; i++) {
      if (g[i]) continue;
      const c = candidates(g, size, i);
      if (c.length === 0) return;
      if (!bestCands || c.length < bestCands.length) {
        best = i;
        bestCands = c;
        if (c.length === 1) break;
      }
    }
    if (best === -1) {
      count++;
      return;
    }
    for (const v of bestCands) {
      g[best] = v;
      solve();
      if (count >= limit) break;
    }
    g[best] = 0;
  };
  solve();
  return count;
}

export function solvedGrid(size, rand) {
  const g = new Array(size * size).fill(0);
  const fill = (i) => {
    if (i === g.length) return true;
    for (const v of shuffle(candidates(g, size, i), rand)) {
      g[i] = v;
      if (fill(i + 1)) return true;
    }
    g[i] = 0;
    return false;
  };
  fill(0);
  return g;
}

/** Remove cells while the puzzle keeps exactly one solution, down to `givens` clues. */
export function makePuzzle(size, givens, seed) {
  const rand = rng(seed);
  const solution = solvedGrid(size, rand);
  const puzzle = solution.slice();
  let filled = puzzle.length;
  for (const i of shuffle([...puzzle.keys()], rand)) {
    if (filled <= givens) break;
    const keep = puzzle[i];
    puzzle[i] = 0;
    if (countSolutions(puzzle, size, 2) !== 1) puzzle[i] = keep;
    else filled--;
  }
  return { size, solution, puzzle };
}

export function isValidPlacement(grid, size, i, v) {
  return !peers(size)[i].some((p) => grid[p] === v);
}

/**
 * How hard a puzzle is for a person, by replaying it with simple human techniques:
 *  - naked single: a cell with only one possible symbol (1 point)
 *  - hidden single: a symbol with only one possible cell in a row/column/box (3 points)
 *  - when neither works, a guess is needed (25 points; the solver then fills one cell from the solution)
 * Fewer clues and more advanced steps give a higher score.
 */
export function logicScore(puzzle, solution, size) {
  const g = puzzle.slice();
  const groupsList = groups(size);
  let score = 0, guesses = 0, hidden = 0;
  const cands = (i) => candidates(g, size, i);
  for (;;) {
    const empty = [...g.keys()].filter((i) => !g[i]);
    if (!empty.length) break;
    const naked = empty.find((i) => cands(i).length === 1);
    if (naked !== undefined) {
      g[naked] = cands(naked)[0];
      score += 1;
      continue;
    }
    let placed = false;
    for (const grp of groupsList) {
      for (let v = 1; v <= size && !placed; v++) {
        if (grp.cells.some((i) => g[i] === v)) continue;
        const spots = grp.cells.filter((i) => !g[i] && cands(i).includes(v));
        if (spots.length === 1) {
          g[spots[0]] = v;
          placed = true;
        }
      }
      if (placed) break;
    }
    if (placed) {
      score += 3;
      hidden++;
      continue;
    }
    const i = empty.reduce((a, b) => (cands(b).length < cands(a).length ? b : a));
    g[i] = solution[i];
    score += 25;
    guesses++;
  }
  return { score, hidden, guesses };
}
