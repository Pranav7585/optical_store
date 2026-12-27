import { getDatabase } from '@netlify/database';
import { drizzle as drizzleNeonHttp } from 'drizzle-orm/neon-http';
import { drizzle as drizzleNodePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from '../../database/schema';

export type AppDb = NodePgDatabase<typeof schema>;

let cachedDb: AppDb | null = null;

function createDb(): AppDb {
  const connection = getDatabase();
  if (connection.driver === 'server') {
    return drizzleNodePg({ client: connection.pool, schema });
  }
  return drizzleNeonHttp({ client: connection.httpClient, schema }) as unknown as AppDb;
}

export function getDb(): AppDb {
  if (!cachedDb) {
    cachedDb = createDb();
  }
  return cachedDb;
}

export { schema };
