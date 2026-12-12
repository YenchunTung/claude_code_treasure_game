import { createClient } from '@libsql/client';

// Production (Vercel): Turso, via TURSO_DATABASE_URL / TURSO_AUTH_TOKEN set by the Vercel integration.
// Local dev: a plain SQLite file. The path is relative to the project root, where npm scripts run.
export const db = createClient({
  url: process.env.TURSO_DATABASE_URL ?? 'file:server/data.sqlite',
  authToken: process.env.TURSO_AUTH_TOKEN,
});

// Created once per process; every request awaits it before touching the DB.
export const dbReady = db.executeMultiple(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    score INTEGER NOT NULL,
    result TEXT NOT NULL,
    played_at TEXT DEFAULT (datetime('now'))
  );
`);

export interface UserRow {
  id: number;
  username: string;
  password_hash: string;
}

export interface ScoreRow {
  id: number;
  score: number;
  result: string;
  played_at: string;
}

type Args = (string | number)[];

/** Run a query and return its rows as plain objects. */
export async function all<T>(sql: string, args: Args = []): Promise<T[]> {
  const rs = await db.execute({ sql, args });
  return rs.rows.map((row) => Object.fromEntries(rs.columns.map((c) => [c, row[c]]))) as T[];
}

export async function get<T>(sql: string, args: Args = []): Promise<T | undefined> {
  return (await all<T>(sql, args))[0];
}
