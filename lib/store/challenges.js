import { openDatabase } from "./sqlite.js";

const g = globalThis;

function createSqliteStore(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS duel_challenges (
      from_name TEXT NOT NULL,
      to_name TEXT NOT NULL,
      config TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      PRIMARY KEY (from_name, to_name)
    )
  `);
  const cleanup = db.prepare("DELETE FROM duel_challenges WHERE expires_at <= ?");
  const upsert = db.prepare(
    `INSERT INTO duel_challenges (from_name, to_name, config, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(from_name, to_name) DO UPDATE SET
       config = excluded.config, created_at = excluded.created_at, expires_at = excluded.expires_at`
  );
  const list = db.prepare(
    "SELECT from_name, config, created_at, expires_at FROM duel_challenges WHERE to_name = ? AND expires_at > ? ORDER BY created_at"
  );
  const listSent = db.prepare(
    "SELECT to_name, config, created_at, expires_at FROM duel_challenges WHERE from_name = ? AND expires_at > ? ORDER BY created_at"
  );
  const take = db.prepare(
    `DELETE FROM duel_challenges
     WHERE from_name = ? AND to_name = ? AND expires_at > ?
     RETURNING config, created_at, expires_at`
  );
  const parse = (row, from, to) => ({
    from,
    to,
    config: JSON.parse(row.config),
    createdAt: Number(row.created_at ?? row.createdAt),
    expiresAt: Number(row.expires_at ?? row.expiresAt),
  });
  return {
    kind: "sqlite",
    async put(from, to, config, expiresAt, createdAt = Date.now()) {
      cleanup.run(Date.now());
      upsert.run(from, to, JSON.stringify(config), createdAt, expiresAt);
    },
    async list(to) {
      const now = Date.now();
      return list.all(to, now).map((row) => parse(row, row.from_name, to));
    },
    async listSent(from) {
      return listSent.all(from, Date.now()).map((row) => parse(row, from, row.to_name));
    },
    async take(from, to) {
      const row = take.get(from, to, Date.now());
      return row ? parse(row, from, to) : null;
    },
  };
}

async function createPgStore() {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS duel_challenges (
      from_name TEXT NOT NULL,
      to_name TEXT NOT NULL,
      config JSONB NOT NULL,
      created_at BIGINT NOT NULL,
      expires_at BIGINT NOT NULL,
      PRIMARY KEY (from_name, to_name)
    )
  `);
  const parse = (row) => ({
    from: row.from_name,
    to: row.to_name,
    config: typeof row.config === "string" ? JSON.parse(row.config) : row.config,
    createdAt: Number(row.created_at),
    expiresAt: Number(row.expires_at),
  });
  return {
    kind: "postgres",
    async put(from, to, config, expiresAt, createdAt = Date.now()) {
      await pool.query("DELETE FROM duel_challenges WHERE expires_at <= $1", [Date.now()]);
      await pool.query(
        `INSERT INTO duel_challenges (from_name, to_name, config, created_at, expires_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT(from_name, to_name) DO UPDATE SET
           config = EXCLUDED.config, created_at = EXCLUDED.created_at, expires_at = EXCLUDED.expires_at`,
        [from, to, JSON.stringify(config), createdAt, expiresAt]
      );
    },
    async list(to) {
      const now = Date.now();
      const { rows } = await pool.query(
        "SELECT from_name, to_name, config, created_at, expires_at FROM duel_challenges WHERE to_name = $1 AND expires_at > $2 ORDER BY created_at",
        [to, now]
      );
      return rows.map(parse);
    },
    async listSent(from) {
      const { rows } = await pool.query(
        "SELECT from_name, to_name, config, created_at, expires_at FROM duel_challenges WHERE from_name = $1 AND expires_at > $2 ORDER BY created_at",
        [from, Date.now()]
      );
      return rows.map(parse);
    },
    async take(from, to) {
      const { rows } = await pool.query(
        `DELETE FROM duel_challenges
         WHERE from_name = $1 AND to_name = $2 AND expires_at > $3
         RETURNING from_name, to_name, config, created_at, expires_at`,
        [from, to, Date.now()]
      );
      return rows[0] ? parse(rows[0]) : null;
    },
  };
}

export async function getChallengeStore() {
  if (!g.__kuizzChallenges) {
    g.__kuizzChallenges = process.env.DATABASE_URL
      ? createPgStore()
      : Promise.resolve(createSqliteStore(openDatabase()));
  }
  return g.__kuizzChallenges;
}
