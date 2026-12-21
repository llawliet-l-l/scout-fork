import type { PGlite } from '@electric-sql/pglite';
import type { StoredRun } from 'src/test-utils/types';

import { drizzle } from 'drizzle-orm/pglite';

import { run } from 'src/services/database/mod';

type CoverageRunSeed = Pick<StoredRun, 'id'> & {
  scheduledAt: string;
  executedAt?: string;
};

export async function storeCoverageRun(
  pglite: PGlite,
  seed: CoverageRunSeed,
): Promise<StoredRun> {
  const storedRun: StoredRun = {
    id: seed.id,
    kind: 'coverage',
    scheduledAt: new Date(seed.scheduledAt),
    executedAt: new Date(seed.executedAt ?? seed.scheduledAt),
  };
  await drizzle({ client: pglite }).insert(run).values(storedRun);

  return storedRun;
}
