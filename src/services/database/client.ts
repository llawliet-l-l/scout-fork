import 'server-only';

import type { Database } from 'src/services/database/types';

import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';

import * as schema from 'src/services/database/schema';
import { DATABASE_URL } from 'src/services/mod';

let database: Database | undefined;

export function getDatabase(): Database {
  if (database) {
    return database;
  }

  if (!DATABASE_URL) {
    throw new Error('DATABASE_URL is not set');
  }

  database = drizzle({ client: neon(DATABASE_URL), schema });

  return database;
}
