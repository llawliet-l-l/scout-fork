import type { PGlite } from '@electric-sql/pglite';
import type { StoredRun } from 'src/test-utils/types';

import { drizzle } from 'drizzle-orm/pglite';

import { RANGO_SOURCE } from 'src/constants/mod';
import { run, sourceToken, stockCoverage } from 'src/services/database/mod';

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
      | 'issuerSymbol'
      | 'listedTokenAddress'
      | 'rangoSymbol'
      | 'rangoDecimals'
      | 'rangoLogo'
    >
  >;

type NativeCoinSeed = Pick<
  typeof sourceToken.$inferSelect,
  'blockchain' | 'symbol' | 'decimals' | 'rangoPrice'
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

export async function storeNativeCoins(
  pglite: PGlite,
  coverageRun: StoredRun,
  nativeCoins: NativeCoinSeed[],
): Promise<void> {
  await drizzle({ client: pglite })
    .insert(sourceToken)
    .values(
      nativeCoins.map((nativeCoin) => ({
        ...nativeCoin,
        address: null,
        source: RANGO_SOURCE,
        fetchedAt: coverageRun.executedAt,
      })),
    );
}
