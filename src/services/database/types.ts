import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import type * as schema from 'src/services/database/schema';

export type Database = NeonHttpDatabase<typeof schema>;
