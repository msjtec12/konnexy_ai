import { Pool } from "@neondatabase/serverless";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";

import { requireDatabaseUrl } from "@/lib/env.server";
import * as schema from "./schema";

export type Database = NeonDatabase<typeof schema>;

let poolInstance: Pool | undefined;
let dbInstance: Database | undefined;

export function getDb(): Database {
  if (!dbInstance) {
    const connectionString = requireDatabaseUrl();
    poolInstance = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
    });
    dbInstance = drizzle(poolInstance, { schema });
  }
  return dbInstance;
}

export const db: Database = new Proxy({} as Database, {
  get(_, prop, receiver) {
    return Reflect.get(getDb(), prop, receiver);
  },
});

export { schema };
