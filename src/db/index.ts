import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { getDatabaseUrl } from "@/lib/env";

const connectionString = getDatabaseUrl();

export const isDatabaseConfigured = Boolean(connectionString);

const globalForDb = globalThis as unknown as {
  pool: Pool | undefined;
};

const isLocalhost =
  Boolean(connectionString) &&
  (connectionString!.includes("localhost") ||
    connectionString!.includes("127.0.0.1"));

export const pool = connectionString
  ? (globalForDb.pool ??
      new Pool({
        connectionString,
        max: process.env.NODE_ENV === "production" ? 5 : 10,
        idleTimeoutMillis: 20_000,
        connectionTimeoutMillis: 10_000,
        ssl: isLocalhost ? false : { rejectUnauthorized: false },
      }))
  : null;

if (process.env.NODE_ENV !== "production" && pool) {
  globalForDb.pool = pool;
}

export const db = pool ? drizzle(pool, { schema }) : null;
