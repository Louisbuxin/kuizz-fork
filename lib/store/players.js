import { ELO_START } from "../game/elo.js";
import { openDatabase } from "./sqlite.js";

const g = globalThis;

const SEARCH_LIMIT = 8;

function likePatterns(query) {
  const escaped = String(query ?? "").replace(/[\\%_]/g, (c) => `\\${c}`);
  return { contains: `%${escaped}%`, prefix: `${escaped}%` };
}

function createSqliteStore(db) {
  const selectPlayer = db.prepare("SELECT name, elo, wins, losses, draws FROM players WHERE name = ?");
  const selectCanonicalName = db.prepare("SELECT name FROM players WHERE name = ? COLLATE NOCASE");
  const existsAccount = db.prepare("SELECT 1 AS found FROM players WHERE name = ? AND hash IS NOT NULL");
  const searchAccounts = db.prepare(
    `SELECT name, elo FROM players
     WHERE hash IS NOT NULL AND lower(name) LIKE ? ESCAPE '\\'
     ORDER BY CASE WHEN lower(name) LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END, elo DESC, name ASC
     LIMIT ?`
  );
  const ensure = db.prepare("INSERT INTO players (name, elo) VALUES (?, ?) ON CONFLICT(name) DO NOTHING");
  const selectCredentials = db.prepare("SELECT salt, hash FROM players WHERE name = ?");
  const setCredentials = db.prepare("UPDATE players SET salt = ?, hash = ? WHERE name = ?");
  const selectAll = db.prepare("SELECT name, elo, wins, losses, draws FROM players ORDER BY elo DESC, name ASC");
  const addResult = db.prepare(
    "UPDATE players SET elo = elo + ?, wins = wins + ?, losses = losses + ?, draws = draws + ? WHERE name = ?"
  );
  return {
    kind: "sqlite",
    async get(name) {
      ensure.run(name, ELO_START);
      return selectPlayer.get(name);
    },
    async canonicalName(name) {
      return selectCanonicalName.get(name)?.name ?? name;
    },
    async exists(name) {
      return Boolean(existsAccount.get(name));
    },
    async search(query, limit = SEARCH_LIMIT) {
      const q = String(query ?? "").trim().toLowerCase();
      if (!q) return [];
      const { contains, prefix } = likePatterns(q);
      return searchAccounts.all(contains, prefix, limit);
    },
    async credentials(name) {
      return selectCredentials.get(name) ?? null;
    },
    async setCredentials(name, salt, hash) {
      ensure.run(name, ELO_START);
      setCredentials.run(salt, hash, name);
    },
    async leaderboard() {
      return selectAll.all();
    },
    async applyResult(a, b, scoreA, delta) {
      const wins = scoreA === 1 ? 1 : 0;
      const losses = scoreA === 0 ? 1 : 0;
      const draws = scoreA === 0.5 ? 1 : 0;
      db.exec("BEGIN IMMEDIATE");
      try {
        ensure.run(a, ELO_START);
        ensure.run(b, ELO_START);
        addResult.run(delta.a, wins, losses, draws, a);
        addResult.run(delta.b, 1 - wins - draws, 1 - losses - draws, draws, b);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
      const pa = selectPlayer.get(a);
      const pb = selectPlayer.get(b);
      return {
        a: { elo: pa.elo, delta: delta.a },
        b: { elo: pb.elo, delta: delta.b },
      };
    },
  };
}

async function createPgStore() {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS players (
      name TEXT PRIMARY KEY,
      elo INTEGER NOT NULL DEFAULT ${ELO_START},
      wins INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0,
      draws INTEGER NOT NULL DEFAULT 0
    )
  `);
  await pool.query("ALTER TABLE players ADD COLUMN IF NOT EXISTS salt TEXT");
  await pool.query("ALTER TABLE players ADD COLUMN IF NOT EXISTS hash TEXT");
  const ensure = async (name, db = pool) => {
    await db.query("INSERT INTO players (name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [name]);
  };
  return {
    kind: "postgres",
    async get(name) {
      await ensure(name);
      const { rows } = await pool.query("SELECT name, elo, wins, losses, draws FROM players WHERE name = $1", [name]);
      return rows[0];
    },
    async canonicalName(name) {
      const { rows } = await pool.query("SELECT name FROM players WHERE lower(name) = lower($1) LIMIT 1", [name]);
      return rows[0]?.name ?? name;
    },
    async exists(name) {
      const { rows } = await pool.query("SELECT 1 FROM players WHERE name = $1 AND hash IS NOT NULL", [name]);
      return rows.length > 0;
    },
    async search(query, limit = SEARCH_LIMIT) {
      const q = String(query ?? "").trim().toLowerCase();
      if (!q) return [];
      const { contains, prefix } = likePatterns(q);
      const { rows } = await pool.query(
        `SELECT name, elo FROM players
         WHERE hash IS NOT NULL AND lower(name) LIKE $1 ESCAPE '\\'
         ORDER BY CASE WHEN lower(name) LIKE $2 ESCAPE '\\' THEN 0 ELSE 1 END, elo DESC, name ASC
         LIMIT $3`,
        [contains, prefix, limit]
      );
      return rows;
    },
    async credentials(name) {
      const { rows } = await pool.query("SELECT salt, hash FROM players WHERE name = $1", [name]);
      return rows[0] ?? null;
    },
    async setCredentials(name, salt, hash) {
      await ensure(name);
      await pool.query("UPDATE players SET salt = $2, hash = $3 WHERE name = $1", [name, salt, hash]);
    },
    async leaderboard() {
      const { rows } = await pool.query("SELECT name, elo, wins, losses, draws FROM players ORDER BY elo DESC, name ASC");
      return rows;
    },
    async applyResult(a, b, scoreA, delta) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await ensure(a, client);
        await ensure(b, client);
        const w = scoreA === 1 ? 1 : 0;
        const l = scoreA === 0 ? 1 : 0;
        const d = scoreA === 0.5 ? 1 : 0;
        await client.query(
          "UPDATE players SET elo = elo + $2, wins = wins + $3, losses = losses + $4, draws = draws + $5 WHERE name = $1",
          [a, delta.a, w, l, d]
        );
        await client.query(
          "UPDATE players SET elo = elo + $2, wins = wins + $3, losses = losses + $4, draws = draws + $5 WHERE name = $1",
          [b, delta.b, l, w, d]
        );
        const pa = await client.query("SELECT name, elo, wins, losses, draws FROM players WHERE name = $1", [a]);
        const pb = await client.query("SELECT name, elo, wins, losses, draws FROM players WHERE name = $1", [b]);
        await client.query("COMMIT");
        return {
          a: { elo: pa.rows[0].elo, delta: delta.a },
          b: { elo: pb.rows[0].elo, delta: delta.b },
        };
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

export async function getPlayerStore() {
  if (!g.__kuizzPlayers) {
    g.__kuizzPlayers = process.env.DATABASE_URL
      ? createPgStore()
      : Promise.resolve(createSqliteStore(openDatabase()));
  }
  return g.__kuizzPlayers;
}
