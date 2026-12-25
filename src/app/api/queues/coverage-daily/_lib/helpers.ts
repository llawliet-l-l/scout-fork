import 'server-only';

import type { MessageMetadata } from '@vercel/queue';
import type { ScheduleQueueMessage } from '@vercel/schedules';
import type { StockListColumns } from 'src/app/api/queues/coverage-daily/_lib/types';
import type { StockTokenCoverage } from 'src/helpers/mod';

import { ROWS_PER_INSERT } from 'src/app/api/queues/coverage-daily/_lib/constants';
import { getStockTokenCoverage, splitIntoChunks } from 'src/helpers/mod';
import { getDatabase, run, stockCoverage } from 'src/services/database/mod';
import { getLegacyRangoClient } from 'src/services/rango/mod';
import {
  convertXStocksStockListToStockTokens,
  fetchXStocksStockList,
} from 'src/services/stockLists/mod';

export async function recordCoverageRun(
  message: ScheduleQueueMessage,
  _metadata: MessageMetadata,
): Promise<void> {
  const executedAt = new Date();
  const database = getDatabase();
  const [rangoMetadata, { pages: xStocksPages, fetchedAt: xStocksFetchedAt }] =
    await Promise.all([
      getLegacyRangoClient().getAllMetadata(),
      fetchXStocksStockList().then((pages) => ({
        pages,
        fetchedAt: new Date(),
      })),
    ]);

  const xStocksCoverage = getStockTokenCoverage(
    convertXStocksStockListToStockTokens(xStocksPages),
    rangoMetadata,
  );
  const stockCoverageRows = [
    ...buildStockCoverageRows(xStocksCoverage, {
      coverageRunId: message.executionId,
      fetchedAt: xStocksFetchedAt,
    }),
  ];

  await database.batch([
    database.insert(run).values({
      id: message.executionId,
      kind: 'coverage',
      scheduledAt: new Date(message.scheduledAt),
      executedAt,
    }),
    ...splitIntoChunks(stockCoverageRows, ROWS_PER_INSERT).map((rows) =>
      database.insert(stockCoverage).values(rows).onConflictDoNothing(),
    ),
  ]);
}

function buildStockCoverageRows(
  stockTokenCoverages: ReadonlyArray<StockTokenCoverage>,
  stockListColumns: StockListColumns,
): (typeof stockCoverage.$inferInsert)[] {
  return stockTokenCoverages.map((stockTokenCoverage) => ({
    ...stockListColumns,
    stockIssuer: stockTokenCoverage.stockIssuer,
    assetId: stockTokenCoverage.assetId,
    issuerSymbol: stockTokenCoverage.issuerSymbol,
    issuerNetwork: stockTokenCoverage.issuerNetwork,
    blockchain: stockTokenCoverage.blockchain,
    address: stockTokenCoverage.address,
    isListed: stockTokenCoverage.listedToken !== null,
    chainStatus: stockTokenCoverage.chainStatus,
    rangoPrice: stockTokenCoverage.listedToken?.usdPrice ?? null,
    rangoSymbol: stockTokenCoverage.listedToken?.symbol ?? null,
    rangoDecimals: stockTokenCoverage.listedToken?.decimals ?? null,
    rangoLogo: stockTokenCoverage.listedToken?.image ?? null,
    source: stockTokenCoverage.stockIssuer,
  }));
}
