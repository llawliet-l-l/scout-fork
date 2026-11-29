import type { PGlite } from '@electric-sql/pglite';
import type { StoredRun } from 'src/test-utils/types';

import { drizzle } from 'drizzle-orm/pglite';

import { run, stockCoverage } from 'src/services/database/mod';

type CoverageRunSeed = Pick<StoredRun, 'id'> & {
  scheduledAt: string;
  executedAt?: string;
};

type StockTokenSeed = Pick<
  typeof stockCoverage.$inferSelect,
  | 'stockIssuer'
  | 'assetId'
  | 'issuerNetwork'
  | 'blockchain'
  | 'address'
  | 'isListed'
  | 'chainStatus'
  | 'rangoPrice'
> &
  Partial<
    Pick<
      typeof stockCoverage.$inferSelect,
      'issuerSymbol' | 'rangoSymbol' | 'rangoDecimals' | 'rangoLogo'
    >
  >;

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

export async function storeStockTokens(
  pglite: PGlite,
  coverageRun: StoredRun,
  stockTokens: StockTokenSeed[],
): Promise<void> {
  await drizzle({ client: pglite })
    .insert(stockCoverage)
    .values(
      stockTokens.map((stockToken) => ({
        ...stockToken,
        issuerSymbol: stockToken.issuerSymbol ?? stockToken.assetId,
        coverageRunId: coverageRun.id,
        source: stockToken.stockIssuer,
        fetchedAt: coverageRun.executedAt,
      })),
    );
}
