import test from "node:test";
import assert from "node:assert/strict";
import { cleanName, createHandler, neonStore } from "../api/scores.js";
import { MAX_SCORE } from "../src/levels.js";

/** In-memory stand-in for the store, with the same rules (best score kept, ties by who got there first). */
function memoryStore() {
  const rows = new Map(), hits = new Map();
  let clock = 0;
  const ranked = () => [...rows.values()].sort((a, b) => b.score - a.score || a.at - b.at);
  return {
    async top(limit) { return ranked().slice(0, limit); },
    async me(id) {
      const i = ranked().findIndex((r) => r.id === id);
      return i < 0 ? null : { rank: i + 1, score: ranked()[i].score };
    },
    async save(id, name, score) {
      const old = rows.get(id);
      rows.set(id, { id, name, score: Math.max(old?.score ?? -1, score), at: !old || score > old.score ? ++clock : old.at });
    },
    async hit(id) { hits.set(id, (hits.get(id) || 0) + 1); return hits.get(id); },
  };
}

function call(handler, req) {
  return new Promise((resolve) => {
    const res = {
      code: 200, headers: {},
      setHeader(k, v) { this.headers[k] = v; },
      status(c) { this.code = c; return this; },
      json(body) { resolve({ code: this.code, body }); },
      end() { resolve({ code: this.code }); },
    };
    handler({ headers: {}, query: {}, ...req }, res);
  });
}

test("leaderboard: saves best scores and ranks players", async () => {
  const store = memoryStore();
  const h = createHandler(() => store);
  const post = (id, name, score) => call(h, { method: "POST", body: { id, name, score } });
  assert.equal((await post("player-aaaa", "Ay Kızı", 300)).code, 200);
  await post("player-bbbb", "Yıldız", 500);
  const r = await post("player-aaaa", "Ay Kızı", 100); // lower score does not replace the best
  assert.deepEqual(r.body.top.map((t) => [t.name, t.score, t.me]), [["Yıldız", 500, false], ["Ay Kızı", 300, true]]);
  assert.deepEqual(r.body.me, { rank: 2, score: 300 });
  const g = await call(h, { method: "GET", query: { id: "player-bbbb" } });
  assert.deepEqual(g.body.me, { rank: 1, score: 500 });
});

test("leaderboard: rejects bad input, rate limits and works without a database", async () => {
  const store = memoryStore();
  const h = createHandler(() => store);
  const bad = (body) => call(h, { method: "POST", body }).then((r) => r.code);
  assert.equal(await bad({ id: "x", name: "Ok Ad", score: 1 }), 400);
  assert.equal(await bad({ id: "player-cccc", name: "!", score: 1 }), 400);
  assert.equal(await bad({ id: "player-cccc", name: "Ad", score: MAX_SCORE + 1 }), 400);
  assert.equal(await bad({ id: "player-cccc", name: "Ad", score: 1.5 }), 400);
  for (let k = 0; k < 20; k++) assert.equal(await bad({ id: "player-dddd", name: "Hızlı", score: k }), 200);
  assert.equal(await bad({ id: "player-dddd", name: "Hızlı", score: 99 }), 429);
  assert.equal(cleanName("  <b>Şeker</b>  Ay!  "), "bŞekerb Ay");
  const off = createHandler(() => null);
  const r = await call(off, { method: "GET" });
  assert.deepEqual([r.code, r.body], [503, { enabled: false }]);
});

test("neon store sends parameterised SQL and creates its tables once", async () => {
  const seen = [];
  const sql = async (query, params = []) => {
    seen.push([query.replace(/\s+/g, " ").trim(), params]);
    if (/RETURNING hits/.test(query)) return [{ hits: 1 }];
    if (/AS rank/.test(query)) return [{ score: 40, rank: "3" }];
    return [];
  };
  const store = neonStore(sql);
  await store.save("player-aaaa", "Ad'; DROP", 40);
  assert.deepEqual(await store.me("player-aaaa"), { rank: 3, score: 40 });
  assert.equal(await store.hit("player-aaaa"), 1);
  assert.equal(seen.filter(([q]) => q.startsWith("CREATE TABLE")).length, 2);
  const insert = seen.find(([q]) => q.startsWith("INSERT INTO lunadoku_scores"));
  assert.deepEqual(insert[1], ["player-aaaa", "Ad'; DROP", 40]); // values travel as parameters, never in the SQL text
  assert.ok(!insert[0].includes("DROP"));
});
