import { drizzle as drizzleNode, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export type DB = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

/**
 * On Vercel, `POSTGRES_URL` (Neon) is injected automatically when a Postgres
 * store is attached. We use Neon's HTTP driver — no TCP connection pooling —
 * which is ideal for serverless functions. Locally (and in this sandbox) we
 * fall back to a standard node-postgres pool reading `DATABASE_URL`.
 */
function createDb(): DB {
  const vercelUrl = process.env.POSTGRES_URL;
  if (vercelUrl) {
    return drizzleNeon(neon(vercelUrl), { schema }) as unknown as DB;
  }

  const localUrl = process.env.DATABASE_URL;
  if (!localUrl) {
    throw new Error("DATABASE_URL is required");
  }

  const pool =
    globalForDb.__arenaNextJsPostgresqlPool ??
    new Pool({ connectionString: localUrl });

  if (process.env.NODE_ENV !== "production") {
    globalForDb.__arenaNextJsPostgresqlPool = pool;
  }

  return drizzleNode(pool, { schema });
}

export const db: DB = createDb();
