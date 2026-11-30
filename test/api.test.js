import test from "node:test";
import assert from "node:assert/strict";
import { cleanName, createHandler } from "../api/scores.js";
import { MAX_SCORE } from "../src/levels.js";

/** In-memory stand-in for the few Redis commands the API uses. */
function fakeRedis() {
  const z = new Map(), h = new Map(), kv = new Map();
  const ranked = () => [...z.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const run = ([cmd, ...a]) => {
    switch (cmd) {
      case "ZRANGE": return ranked().slice(+a[1], +a[2] + 1).flatMap(([id, s]) => [id, String(s)]);
      case "ZREVRANK": { const i = ranked().findIndex(([id]) => id === a[1]); return i < 0 ? null : i; }
      case "ZSCORE": return z.has(a[1]) ? String(z.get(a[1])) : null;
      case "ZADD": { const [, , score, id] = a; if (!z.has(id) || +score > z.get(id)) z.set(id, +score); return 1; }
      case "HSET": h.set(a[1], a[2]); return 1;
      case "HMGET": return a.slice(1).map((id) => h.get(id) ?? null);
      case "INCR": kv.set(a[0], (kv.get(a[0]) || 0) + 1); return kv.get(a[0]);
      case "EXPIRE": return 1;
      default: throw new Error(cmd);
    }
  };
  return async (cmds) => cmds.map(run);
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
  const redis = fakeRedis();
  const h = createHandler(() => redis);
  const post = (id, name, score) => call(h, { method: "POST", body: { id, name, score } });
  assert.equal((await post("player-aaaa", "Ay Kızı", 300)).code, 200);
  await post("player-bbbb", "Yıldız", 500);
  const r = await post("player-aaaa", "Ay Kızı", 100); // lower score does not replace the best
  assert.deepEqual(r.body.top.map((t) => [t.name, t.score, t.me]), [["Yıldız", 500, false], ["Ay Kızı", 300, true]]);
  assert.deepEqual(r.body.me, { rank: 2, score: 300 });
  const g = await call(h, { method: "GET", query: { id: "player-bbbb" } });
  assert.deepEqual(g.body.me, { rank: 1, score: 500 });
});

test("leaderboard: rejects bad input and works without a database", async () => {
  const h = createHandler(() => fakeRedis());
  const bad = (body) => call(h, { method: "POST", body }).then((r) => r.code);
  assert.equal(await bad({ id: "x", name: "Ok Ad", score: 1 }), 400);
  assert.equal(await bad({ id: "player-cccc", name: "!", score: 1 }), 400);
  assert.equal(await bad({ id: "player-cccc", name: "Ad", score: MAX_SCORE + 1 }), 400);
  assert.equal(await bad({ id: "player-cccc", name: "Ad", score: 1.5 }), 400);
  assert.equal(cleanName("  <b>Şeker</b>  Ay!  "), "bŞekerb Ay");
  const off = createHandler(() => null);
  const r = await call(off, { method: "GET" });
  assert.deepEqual([r.code, r.body], [503, { enabled: false }]);
});
