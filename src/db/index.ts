import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite, PgliteDatabase } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres, PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import path from "path";
import fs from "fs";
import * as schema from "./schema";
import { seedDatabase } from "./seed-data";

export type RelayDb =
  | PgliteDatabase<typeof schema>
  | PostgresJsDatabase<typeof schema>;

type GlobalDbState = typeof globalThis & {
  __relayDb?: RelayDb;
  __relayPglite?: PGlite;
  __relayPgClient?: ReturnType<typeof postgres>;
  __relayInitPromise?: Promise<void>;
};

const g = globalThis as GlobalDbState;

function createDbInstance(): {
  db: RelayDb;
  rawExec: (sql: string) => Promise<void>;
} {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (databaseUrl) {
    if (!g.__relayPgClient) {
      g.__relayPgClient = postgres(databaseUrl, {
        max: 5,
        idle_timeout: 20,
        prepare: false,
      });
    }
    const client = g.__relayPgClient;
    if (!g.__relayDb) {
      g.__relayDb = drizzlePostgres(client, { schema });
    }
    return {
      db: g.__relayDb,
      rawExec: async (sqlStr: string) => {
        await client.unsafe(sqlStr);
      },
    };
  }

  if (!g.__relayPglite) {
    const dataDir =
      process.env.VERCEL === "1"
        ? "/tmp/.pglite-relay"
        : path.join(process.cwd(), ".pglite");
    fs.mkdirSync(dataDir, { recursive: true });
    g.__relayPglite = new PGlite(dataDir);
  }
  const pglite = g.__relayPglite;
  if (!g.__relayDb) {
    g.__relayDb = drizzlePglite(pglite, { schema });
  }
  return {
    db: g.__relayDb,
    rawExec: async (sqlStr: string) => {
      await pglite.exec(sqlStr);
    },
  };
}

const DDL_STATEMENTS = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT 'Full-Stack Engineer',
  avatar_color TEXT NOT NULL DEFAULT '#6366f1',
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  last_seen_at TIMESTAMP NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT 'Full-Stack Engineer';
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_color TEXT NOT NULL DEFAULT '#6366f1';
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMP NOT NULL DEFAULT NOW();

CREATE TABLE IF NOT EXISTS channels (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'public',
  dm_key TEXT UNIQUE,
  created_by TEXT REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  channel_id TEXT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id TEXT,
  content TEXT NOT NULL,
  is_ai BOOLEAN NOT NULL DEFAULT FALSE,
  ai_model TEXT,
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  edited_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS message_reactions (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS message_reactions_unique_idx
  ON message_reactions (message_id, user_id, emoji);

CREATE TABLE IF NOT EXISTS channel_tasks (
  id TEXT PRIMARY KEY,
  channel_id TEXT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  assignee_name TEXT NOT NULL DEFAULT 'Unassigned',
  priority TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'todo',
  source_message_id TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS typing_events (
  channel_id TEXT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  PRIMARY KEY (channel_id, user_id)
);
`;

export async function getDb(): Promise<RelayDb> {
  const { db, rawExec } = createDbInstance();

  if (!g.__relayInitPromise) {
    g.__relayInitPromise = (async () => {
      await rawExec(DDL_STATEMENTS);
      await seedDatabase(db);
    })().catch((err) => {
      g.__relayInitPromise = undefined;
      throw err;
    });
  }

  await g.__relayInitPromise;
  return db;
}

export function isPostgresUrlConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}
