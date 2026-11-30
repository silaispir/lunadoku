// Leaderboard API (Vercel serverless function).
//   GET  /api/scores?id=<playerId>          -> top 20 and the player's own rank
//   POST /api/scores {id, name, score}      -> saves the player's best score, returns the same as GET
// Scores live in a Neon Postgres table (connected through the Vercel dashboard), queried over
// Neon's HTTP SQL endpoint so no driver package is needed. Without DATABASE_URL the endpoint
// answers 503 and the game shows only the local score.
import { MAX_SCORE } from "../src/levels.js";

const TOP = 20;

/** Runs one parameterised query through Neon's HTTP endpoint and returns the rows. */
function neonSql(connectionString) {
  const host = new URL(connectionString).hostname;
  return async (query, params = []) => {
    const res = await fetch(`https://${host}/sql`, {
      method: "POST",
      headers: { "Neon-Connection-String": connectionString, "Content-Type": "application/json" },
      body: JSON.stringify({ query, params }),
    });
    if (!res.ok) throw new Error(`neon ${res.status}: ${await res.text()}`);
    return (await res.json()).rows;
  };
}

/** The leaderboard storage, as the handful of operations the API needs. */
export function neonStore(sql) {
  let ready = null;
  const setup = () =>
    (ready ??= (async () => {
      await sql(`CREATE TABLE IF NOT EXISTS lunadoku_scores (
        id text PRIMARY KEY, name text NOT NULL, score integer NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`);
      await sql(`CREATE TABLE IF NOT EXISTS lunadoku_rate (
        id text PRIMARY KEY, hits integer NOT NULL, window_start timestamptz NOT NULL DEFAULT now())`);
    })().catch((e) => {
      ready = null;
      throw e;
    }));
  return {
    async top(limit) {
      await setup();
      return sql("SELECT id, name, score FROM lunadoku_scores ORDER BY score DESC, updated_at ASC LIMIT $1", [limit]);
    },
    async me(id) {
      await setup();
      const rows = await sql(
        `SELECT s.score, 1 + (SELECT count(*) FROM lunadoku_scores o
           WHERE o.score > s.score OR (o.score = s.score AND o.updated_at < s.updated_at)) AS rank
         FROM lunadoku_scores s WHERE s.id = $1`, [id]);
      return rows[0] ? { rank: +rows[0].rank, score: +rows[0].score } : null;
    },
    // a score only ever goes up, so replaying an old save cannot lower it
    async save(id, name, score) {
      await setup();
      await sql(
        `INSERT INTO lunadoku_scores (id, name, score) VALUES ($1, $2, $3)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name,
           score = GREATEST(lunadoku_scores.score, EXCLUDED.score),
           updated_at = CASE WHEN EXCLUDED.score > lunadoku_scores.score THEN now() ELSE lunadoku_scores.updated_at END`,
        [id, name, score]);
    },
    /** Counts a save in the player's current one-minute window and returns the count. */
    async hit(id) {
      await setup();
      const rows = await sql(
        `INSERT INTO lunadoku_rate (id, hits) VALUES ($1, 1)
         ON CONFLICT (id) DO UPDATE SET
           hits = CASE WHEN lunadoku_rate.window_start < now() - interval '1 minute' THEN 1 ELSE lunadoku_rate.hits + 1 END,
           window_start = CASE WHEN lunadoku_rate.window_start < now() - interval '1 minute' THEN now() ELSE lunadoku_rate.window_start END
         RETURNING hits`, [id]);
      return +rows[0].hits;
    },
  };
}

let defaultStore;
function fromEnv() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) return null;
  return (defaultStore ??= neonStore(neonSql(url)));
}

export const cleanName = (s) =>
  String(s ?? "").normalize("NFC").replace(/[^\p{L}\p{N} _.-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 14);
const validId = (s) => typeof s === "string" && /^[a-z0-9-]{8,40}$/i.test(s);

async function board(store, id) {
  const [rows, me] = await Promise.all([store.top(TOP), validId(id) ? store.me(id) : null]);
  return {
    enabled: true,
    top: rows.map((r, k) => ({ rank: k + 1, name: r.name, score: +r.score, me: r.id === id })),
    me,
  };
}

export function createHandler(getStore = fromEnv) {
  return async function handler(req, res) {
    res.setHeader("Access-Control-Allow-Origin", "*"); // the GitHub Pages copy calls this too
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "OPTIONS") return res.status(204).end();
    const store = getStore();
    if (!store) return res.status(503).json({ enabled: false });
    try {
      if (req.method === "GET") return res.status(200).json(await board(store, req.query?.id));
      if (req.method !== "POST") return res.status(405).json({ error: "method" });
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
      const name = cleanName(body.name), score = body.score;
      if (!validId(body.id) || name.length < 2 || !Number.isInteger(score) || score < 0 || score > MAX_SCORE)
        return res.status(400).json({ error: "invalid" });
      if ((await store.hit(body.id)) > 20) return res.status(429).json({ error: "slow down" }); // 20 saves a minute
      await store.save(body.id, name, score);
      return res.status(200).json(await board(store, body.id));
    } catch (e) {
      console.error(e);
      return res.status(502).json({ error: "storage" });
    }
  };
}

export default createHandler();
