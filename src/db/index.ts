import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

export const isDatabaseConfigured = Boolean(connectionString);

const globalForDb = globalThis as unknown as {
  pool: Pool | undefined;
};

const pool = connectionString
  ? (globalForDb.pool ??
      new Pool({
        connectionString,
        ssl: connectionString.includes("localhost")
          ? false
          : { rejectUnauthorized: false },
      }))
  : null;

if (process.env.NODE_ENV !== "production" && pool) {
  globalForDb.pool = pool;
}

export const db = pool ? drizzle(pool, { schema }) : null;
