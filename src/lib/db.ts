import { isTauri } from "./platform";
import { idbGet, idbSet } from "./idb";

type Param = string | number | null;

export interface Db {
  select<T>(sql: string, params?: Param[]): Promise<T[]>;
  execute(sql: string, params?: Param[]): Promise<void>;
}

// Schema migrations. Append new entries; never edit or reorder old ones once shipped, because
// people's libraries have already run them.
const MIGRATIONS: string[] = [
  `
  CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    file_name TEXT NOT NULL DEFAULT '',
    text TEXT NOT NULL DEFAULT '',
    added_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS visuals (
    id TEXT PRIMARY KEY,
    note_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    spec TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS visuals_note ON visuals(note_id);
  `,
];

async function migrate(db: Db) {
  await db.execute("CREATE TABLE IF NOT EXISTS _meta (key TEXT PRIMARY KEY, value TEXT)");
  const rows = await db.select<{ value: string }>("SELECT value FROM _meta WHERE key = 'version'");
  let version = rows.length ? Number(rows[0].value) : 0;
  for (; version < MIGRATIONS.length; version++) {
    for (const stmt of MIGRATIONS[version].split(";").map((s) => s.trim()).filter(Boolean)) {
      try {
        await db.execute(stmt);
      } catch (e) {
        // A migration that was cut off halfway (the app quit mid-way) runs again from the top on the
        // next launch; the parts that already went through are fine to skip.
        if (!/duplicate column name|already exists/i.test(String(e))) throw e;
      }
    }
    await db.execute("INSERT OR REPLACE INTO _meta (key, value) VALUES ('version', ?)", [String(version + 1)]);
  }
}

// Desktop: real SQLite file in the app's data folder, via the Tauri SQL plugin.
async function openTauriDb(): Promise<Db> {
  const { default: Database } = await import("@tauri-apps/plugin-sql");
  const sql = await Database.load("sqlite:pord.db");
  return {
    select: (q, p = []) => sql.select(q, p),
    execute: async (q, p = []) => {
      await sql.execute(q, p);
    },
  };
}

// Browser: SQLite compiled to WebAssembly (sql.js), saved into IndexedDB after each change.
async function openBrowserDb(): Promise<Db> {
  const [{ default: initSqlJs }, { default: wasmUrl }] = await Promise.all([import("sql.js"), import("sql.js/dist/sql-wasm.wasm?url")]);
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  const saved = await idbGet("sqlite");
  const sql = saved ? new SQL.Database(saved) : new SQL.Database();

  let saveTimer: number | undefined;
  const persist = () => {
    clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => void idbSet("sqlite", sql.export()), 250);
  };
  window.addEventListener("beforeunload", () => void idbSet("sqlite", sql.export()));

  return {
    async select<T>(q: string, p: Param[] = []) {
      const stmt = sql.prepare(q);
      stmt.bind(p);
      const out: T[] = [];
      while (stmt.step()) out.push(stmt.getAsObject() as T);
      stmt.free();
      return out;
    },
    async execute(q, p = []) {
      sql.run(q, p);
      persist();
    },
  };
}

let dbPromise: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = (isTauri() ? openTauriDb() : openBrowserDb())
      .then(async (db) => {
        await migrate(db);
        return db;
      })
      .catch((e) => {
        // Try again next time instead of failing every later call with the same error.
        dbPromise = null;
        throw new Error(`Couldn't open the notes database: ${e instanceof Error ? e.message : String(e)}`);
      });
  }
  return dbPromise;
}
