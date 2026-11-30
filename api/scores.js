// Leaderboard API (Vercel serverless function).
//   GET  /api/scores?id=<playerId>          -> top 20 and the player's own rank
//   POST /api/scores {id, name, score}      -> saves the player's best score, returns the same as GET
// Scores live in a Redis sorted set (Upstash, connected through the Vercel dashboard). Without the
// database environment variables the endpoint answers 503 and the game shows only the local score.
import { MAX_SCORE } from "../src/levels.js";

const BOARD = "lunadoku:scores";
const NAMES = "lunadoku:names";
const TOP = 20;

/** Runs Redis commands through the Upstash REST pipeline. Returns null when no database is set up. */
function upstash() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return async (commands) => {
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(commands),
    });
    if (!res.ok) throw new Error(`redis ${res.status}`);
    return (await res.json()).map((r) => {
      if (r.error) throw new Error(r.error);
      return r.result;
    });
  };
}

export const cleanName = (s) =>
  String(s ?? "").normalize("NFC").replace(/[^\p{L}\p{N} _.-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 14);
const validId = (s) => typeof s === "string" && /^[a-z0-9-]{8,40}$/i.test(s);

async function board(redis, id) {
  const [flat, rank, mine] = await redis([
    ["ZRANGE", BOARD, "0", String(TOP - 1), "REV", "WITHSCORES"],
    ["ZREVRANK", BOARD, validId(id) ? id : "-"],
    ["ZSCORE", BOARD, validId(id) ? id : "-"],
  ]);
  const ids = [], scores = [];
  for (let k = 0; k < flat.length; k += 2) ids.push(flat[k]), scores.push(+flat[k + 1]);
  const names = ids.length ? (await redis([["HMGET", NAMES, ...ids]]))[0] : [];
  return {
    enabled: true,
    top: ids.map((pid, k) => ({ rank: k + 1, name: names[k] || "Gizemli", score: scores[k], me: pid === id })),
    me: rank === null || rank === undefined ? null : { rank: rank + 1, score: +mine },
  };
}

export function createHandler(getRedis = upstash) {
  return async function handler(req, res) {
    res.setHeader("Access-Control-Allow-Origin", "*"); // the GitHub Pages copy calls this too
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "OPTIONS") return res.status(204).end();
    const redis = getRedis();
    if (!redis) return res.status(503).json({ enabled: false });
    try {
      if (req.method === "GET") return res.status(200).json(await board(redis, req.query?.id));
      if (req.method !== "POST") return res.status(405).json({ error: "method" });
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
      const name = cleanName(body.name), score = body.score;
      if (!validId(body.id) || name.length < 2 || !Number.isInteger(score) || score < 0 || score > MAX_SCORE)
        return res.status(400).json({ error: "invalid" });
      // at most 20 saves per player and 60 per address each minute
      const ip = String(req.headers?.["x-forwarded-for"] || "").split(",")[0].trim() || "?";
      const [hits, , ipHits] = await redis([
        ["INCR", `lunadoku:rate:${body.id}`], ["EXPIRE", `lunadoku:rate:${body.id}`, "60"],
        ["INCR", `lunadoku:ip:${ip}`], ["EXPIRE", `lunadoku:ip:${ip}`, "60"],
      ]);
      if (hits > 20 || ipHits > 60) return res.status(429).json({ error: "slow down" });
      // GT: a score only ever goes up, so replaying an old save cannot lower it
      await redis([["ZADD", BOARD, "GT", String(score), body.id], ["HSET", NAMES, body.id, name]]);
      return res.status(200).json(await board(redis, body.id));
    } catch {
      return res.status(502).json({ error: "storage" });
    }
  };
}

export default createHandler();
