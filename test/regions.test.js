import test from "node:test";
import assert from "node:assert/strict";
import { R_LEVEL_COUNT, blockedBy, countRegionSolutions, regionLevel } from "../src/regions.js";

test("every Ay Bölgeleri level is valid and has exactly one solution", () => {
  for (let l = 1; l <= R_LEVEL_COUNT; l++) {
    const { n, regions, solution } = regionLevel(l);
    assert.equal(regions.length, n * n);
    assert.equal(new Set(regions).size, n, `level ${l}: region count`);
    assert.equal(new Set(solution).size, n, `level ${l}: one per column`);
    assert.equal(new Set(solution.map((c, r) => regions[r * n + c])).size, n, `level ${l}: one per region`);
    for (let r = 1; r < n; r++) assert.ok(Math.abs(solution[r] - solution[r - 1]) > 1, `level ${l}: moons touch`);
    assert.equal(countRegionSolutions(n, regions, 2), 1, `level ${l}: not unique`);
  }
});

test("regions are connected", () => {
  for (const l of [1, 15, 30]) {
    const { n, regions } = regionLevel(l);
    for (let g = 0; g < n; g++) {
      const cells = regions.map((v, i) => (v === g ? i : -1)).filter((i) => i >= 0);
      const seen = new Set([cells[0]]), stack = [cells[0]];
      while (stack.length) {
        const i = stack.pop(), r = Math.floor(i / n), c = i % n;
        for (const j of [i - n, i + n, c > 0 ? i - 1 : -1, c < n - 1 ? i + 1 : -1])
          if (j >= 0 && j < n * n && regions[j] === g && !seen.has(j)) { seen.add(j); stack.push(j); }
      }
      assert.equal(seen.size, cells.length, `level ${l} region ${g}`);
    }
  }
});

test("blockedBy covers row, column, region and neighbours", () => {
  const n = 5, regions = [...Array(25)].map((_, i) => Math.floor(i / 5)); // region = row
  const b = blockedBy(n, regions, 12); // centre
  assert.ok(b.has(10) && b.has(2) && b.has(6) && b.has(18) && !b.has(12) && !b.has(0));
});
