import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Server-only connection. It connects as the database owner and BYPASSES RLS,
// so every query here must filter by the current user's shop_id.
const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };

const client =
  globalForDb.pgClient ??
  // Use Supabase's Session pooler (port 5432). The Transaction pooler (6543) hangs when more
  // queries run at once than there are connections. prepare: false works with both.
  postgres(process.env.DATABASE_URL!, {
    prepare: false,
    // On Vercel each server copy opens its own connections; keep them few so the free pooler is not exhausted.
    max: process.env.VERCEL ? 3 : 10,
    idle_timeout: process.env.VERCEL ? 10 : 60,
  });

if (process.env.NODE_ENV !== "production") globalForDb.pgClient = client;

export const db = drizzle(client, { schema });
