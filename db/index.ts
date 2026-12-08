import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// Server-only connection. It connects as the database owner and BYPASSES RLS,
// so every query here must filter by the current user's shop_id.
//
// Use Supabase's Transaction pooler (port 6543): it allows many clients, which Vercel needs
// because it runs several copies of the app. The `pg` library sends one query at a time per
// connection, which this pooler handles reliably.
const globalForDb = globalThis as unknown as { pgPool?: Pool };

const pool =
  globalForDb.pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: process.env.VERCEL ? 5 : 10,
    idleTimeoutMillis: process.env.VERCEL ? 5_000 : 30_000,
    connectionTimeoutMillis: 15_000,
    // Encrypt the connection to Supabase.
    ssl: { rejectUnauthorized: false },
  });

if (process.env.NODE_ENV !== "production") globalForDb.pgPool = pool;

export const db = drizzle(pool, { schema });
