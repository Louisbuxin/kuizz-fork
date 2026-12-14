import { openDatabase } from "./sqlite.js";

const g = globalThis;

function createSqliteStore(db) {
  const upsert = db.prepare(
    "INSERT INTO push_subscriptions (name, endpoint, subscription, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(name, endpoint) DO UPDATE SET subscription = excluded.subscription, updated_at = excluded.updated_at"
  );
  const remove = db.prepare("DELETE FROM push_subscriptions WHERE name = ? AND endpoint = ?");
  const selectAll = db.prepare("SELECT endpoint, subscription FROM push_subscriptions WHERE name = ?");
  return {
    kind: "sqlite",
    async add(name, endpoint, subscription) {
      upsert.run(name, endpoint, subscription, Date.now());
    },
    async remove(name, endpoint) {
      remove.run(name, endpoint);
    },
    async all(name) {
      return selectAll.all(name);
    },
  };
}

async function createPgStore() {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      name TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      subscription TEXT NOT NULL,
      updated_at BIGINT NOT NULL,
      PRIMARY KEY (name, endpoint)
    )
  `);
  return {
    kind: "postgres",
    async add(name, endpoint, subscription) {
      await pool.query(
        `INSERT INTO push_subscriptions (name, endpoint, subscription, updated_at) VALUES ($1, $2, $3, $4)
         ON CONFLICT (name, endpoint) DO UPDATE SET subscription = EXCLUDED.subscription, updated_at = EXCLUDED.updated_at`,
        [name, endpoint, subscription, Date.now()]
      );
    },
    async remove(name, endpoint) {
      await pool.query("DELETE FROM push_subscriptions WHERE name = $1 AND endpoint = $2", [name, endpoint]);
    },
    async all(name) {
      const { rows } = await pool.query("SELECT endpoint, subscription FROM push_subscriptions WHERE name = $1", [name]);
      return rows;
    },
  };
}

export async function getPushStore() {
  if (!g.__kuizzPush) {
    g.__kuizzPush = process.env.DATABASE_URL
      ? createPgStore()
      : Promise.resolve(createSqliteStore(openDatabase()));
  }
  return g.__kuizzPush;
}
