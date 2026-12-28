import 'server-only';

import type { MessageMetadata } from '@vercel/queue';
import type { ScheduleQueueMessage } from '@vercel/schedules';
import type { Token } from 'rango-sdk';
import type { StockListColumns } from 'src/app/api/queues/coverage-daily/_lib/types';
import type { StockTokenCoverage } from 'src/helpers/mod';

import { lt, sql } from 'drizzle-orm';

import { ROWS_PER_INSERT } from 'src/app/api/queues/coverage-daily/_lib/constants';
import { RANGO_SOURCE } from 'src/constants/mod';
import {
  getChainAddressKey,
  getEvmChains,
  getStockTokenCoverage,
  getUsdcAndUsdtTokens,
  splitIntoChunks,
} from 'src/helpers/mod';
import {
  getDatabase,
  run,
  sourceToken,
  stockCoverage,
} from 'src/services/database/mod';
import { getLegacyRangoClient } from 'src/services/rango/mod';
import {
  convertBStocksStockListToStockTokens,
  convertXStocksStockListToStockTokens,
  fetchBStocksStockList,
  fetchXStocksStockList,
} from 'src/services/stockLists/mod';

export async function recordCoverageRun(
  message: ScheduleQueueMessage,
  _metadata: MessageMetadata,
): Promise<void> {
  const executedAt = new Date();
  const database = getDatabase();
  const [
    { fetched: rangoMetadata, fetchedAt: metadataFetchedAt },
    { fetched: xStocksPages, fetchedAt: xStocksFetchedAt },
    { fetched: bStocksStockList, fetchedAt: bStocksFetchedAt },
  ] = await Promise.all([
    runFetchAndGetFetchedAt(
      getLegacyRangoClient().getAllMetadata.bind(getLegacyRangoClient()),
    ),
    runFetchAndGetFetchedAt(fetchXStocksStockList),
    runFetchAndGetFetchedAt(fetchBStocksStockList),
  ]);

  const xStocksCoverage = getStockTokenCoverage(
    convertXStocksStockListToStockTokens(xStocksPages),
    rangoMetadata,
  );
  const bStocksCoverage = getStockTokenCoverage(
    convertBStocksStockListToStockTokens(bStocksStockList),
    rangoMetadata,
  );
  const stockCoverageRows = [
    ...buildStockCoverageRows(xStocksCoverage, {
      coverageRunId: message.executionId,
      fetchedAt: xStocksFetchedAt,
    }),
    ...buildStockCoverageRows(bStocksCoverage, {
      coverageRunId: message.executionId,
      fetchedAt: bStocksFetchedAt,
    }),
  ];
  const sourceTokenRows = getFirstTokenPerChainAndAddress(
    [
      ...rangoMetadata.tokens.filter(isNativeCoin),
      ...getUsdcAndUsdtTokens(rangoMetadata),
    ],
    getEvmChains(rangoMetadata.blockchains),
  ).map((token) => ({
    blockchain: token.blockchain,
    address: token.address,
    symbol: token.symbol,
    decimals: token.decimals,
    rangoPrice: token.usdPrice,
    source: RANGO_SOURCE,
    fetchedAt: metadataFetchedAt,
  }));

  await database.batch([
    database.insert(run).values({
      id: message.executionId,
      kind: 'coverage',
      scheduledAt: new Date(message.scheduledAt),
      executedAt,
    }),
    ...splitIntoChunks(sourceTokenRows, ROWS_PER_INSERT).map((rows) =>
      database
        .insert(sourceToken)
        .values(rows)
        .onConflictDoUpdate({
          target: [sourceToken.blockchain, sourceToken.address],
          set: {
            symbol: sql`excluded.symbol`,
            decimals: sql`excluded.decimals`,
            rangoPrice: sql`excluded.rango_price`,
            source: sql`excluded.source`,
            fetchedAt: sql`excluded.fetched_at`,
          },
        }),
    ),
    database
      .delete(sourceToken)
      .where(lt(sourceToken.fetchedAt, metadataFetchedAt)),
    ...splitIntoChunks(stockCoverageRows, ROWS_PER_INSERT).map((rows) =>
      database.insert(stockCoverage).values(rows).onConflictDoNothing(),
    ),
  ]);
}

async function runFetchAndGetFetchedAt<Fetched>(
  fetchSource: () => Promise<Fetched>,
): Promise<{ fetched: Fetched; fetchedAt: Date }> {
  const fetched = await fetchSource();

  return { fetched, fetchedAt: new Date() };
}

function isNativeCoin(token: Token): boolean {
  return token.address === null;
}

// Rango can repeat a listing, and an upsert cannot touch one row twice.
function getFirstTokenPerChainAndAddress(
  tokens: ReadonlyArray<Token>,
  evmChains: ReadonlySet<string>,
): Token[] {
  const tokenByChainAddressKey = new Map<string, Token>();
  for (const token of tokens) {
    const chainAddressKey =
      token.address === null
        ? token.blockchain
        : getChainAddressKey(token.blockchain, token.address, evmChains);
    if (!tokenByChainAddressKey.has(chainAddressKey)) {
      tokenByChainAddressKey.set(chainAddressKey, token);
    }
  }

  return [...tokenByChainAddressKey.values()];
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
    listedTokenAddress:
      stockTokenCoverage.listedToken === null
        ? null
        : stockTokenCoverage.listedToken.address,
    rangoSymbol: stockTokenCoverage.listedToken?.symbol ?? null,
    rangoDecimals: stockTokenCoverage.listedToken?.decimals ?? null,
    rangoLogo: stockTokenCoverage.listedToken?.image ?? null,
    source: stockTokenCoverage.stockIssuer,
  }));
}
