import 'server-only';

import type { RunStockTokens } from 'src/types/mod';

import { and, asc, eq } from 'drizzle-orm';

import { getDatabase, run, stockCoverage } from 'src/services/database/mod';

export async function findRunStockTokensOrNull(
  runId: string,
): Promise<RunStockTokens | null> {
  const database = getDatabase();
  const [runRows, stockTokens] = await database.batch([
    database
      .select({ id: run.id })
      .from(run)
      .where(and(eq(run.id, runId), eq(run.kind, 'coverage'))),
    database
      .select({
        stockIssuer: stockCoverage.stockIssuer,
        assetId: stockCoverage.assetId,
        issuerNetwork: stockCoverage.issuerNetwork,
        blockchain: stockCoverage.blockchain,
        address: stockCoverage.address,
        isListed: stockCoverage.isListed,
        chainStatus: stockCoverage.chainStatus,
        rangoPrice: stockCoverage.rangoPrice,
        rangoSymbol: stockCoverage.rangoSymbol,
        rangoDecimals: stockCoverage.rangoDecimals,
        rangoLogo: stockCoverage.rangoLogo,
      })
      .from(stockCoverage)
      .where(eq(stockCoverage.coverageRunId, runId))
      .orderBy(
        asc(stockCoverage.stockIssuer),
        asc(stockCoverage.assetId),
        asc(stockCoverage.blockchain),
        asc(stockCoverage.issuerNetwork),
        asc(stockCoverage.address),
      ),
  ]);
  if (runRows.length === 0) {
    return null;
  }

  return {
    stockTokens,
  };
}
