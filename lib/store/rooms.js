import { openDatabase } from "./sqlite.js";

const g = globalThis;

function createSqliteRoomStore(db) {
  const save = db.prepare(
    "INSERT INTO rooms (code, mode, state, updated_at) VALUES (?, ?, ?, ?) " +
      "ON CONFLICT(code) DO UPDATE SET mode = excluded.mode, state = excluded.state, updated_at = excluded.updated_at"
  );
  const remove = db.prepare("DELETE FROM rooms WHERE code = ?");
  const list = db.prepare("SELECT code, state FROM rooms");
  return {
    kind: "sqlite",
    async save(record) {
      save.run(record.code, record.mode, JSON.stringify(record.state), Date.now());
    },
    async remove(code) {
      remove.run(String(code).toUpperCase());
    },
    async list() {
      return list.all().map((r) => {
        try {
          return { code: r.code, state: JSON.parse(r.state) };
        } catch {
          return null;
        }
      }).filter(Boolean);
    },
  };
}

async function createPgRoomStore() {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS rooms (
      code TEXT PRIMARY KEY,
      mode TEXT NOT NULL,
      state JSONB NOT NULL,
      updated_at BIGINT NOT NULL
    )
  `);
  return {
    kind: "postgres",
    async save(record) {
      await pool.query(
        `INSERT INTO rooms (code, mode, state, updated_at) VALUES ($1, $2, $3, $4)
         ON CONFLICT (code) DO UPDATE SET mode = excluded.mode, state = excluded.state, updated_at = excluded.updated_at`,
        [record.code, record.mode, JSON.stringify(record.state), Date.now()]
      );
    },
    async remove(code) {
      await pool.query("DELETE FROM rooms WHERE code = $1", [String(code).toUpperCase()]);
    },
    async list() {
      const { rows } = await pool.query("SELECT code, state FROM rooms");
      return rows.map((r) => ({ code: r.code, state: typeof r.state === "string" ? JSON.parse(r.state) : r.state }));
    },
  };
}

export function getRoomStore() {
  if (!g.__kuizzRoomStore) {
    g.__kuizzRoomStore = process.env.DATABASE_URL ? createPgRoomStore() : Promise.resolve(createSqliteRoomStore(openDatabase()));
  }
  return g.__kuizzRoomStore;
}
