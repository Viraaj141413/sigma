import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";

try {
  if (neonConfig && typeof neonConfig === "object") {
    // Some versions of @neondatabase/serverless may not export neonConfig.
    // Only set the websocket constructor when available to avoid crashes.
    // @ts-ignore
    neonConfig.webSocketConstructor = ws;
  }
} catch (err) {
  console.warn("neonConfig not available, skipping websocket constructor override:", err);
}

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
export const db = drizzle({ client: pool, schema });
