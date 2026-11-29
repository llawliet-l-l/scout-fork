import type { PGlite } from '@electric-sql/pglite';
import type { findStockTokenCountsByRunId as FindStockTokenCountsByRunId } from 'src/app/api/runs/_lib/helpers';
import type { ChainStatus } from 'src/constants/mod';
import type { StoredRun } from 'src/test-utils/mod';
import type { StockTokenCounts } from 'src/types/mod';

import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import {
  startTestDatabase,
  storeCoverageRun,
  storeStockTokens,
  TEST_DATABASE_URL,
} from 'src/test-utils/mod';

const RUN_ID = 'exec_coverage_2026_11_14';
const OTHER_RUN_ID = 'exec_coverage_2026_11_13';
const SCHEDULED_DAY_BY_RUN_ID: Readonly<Record<string, string>> = {
  [RUN_ID]: '2026-11-14',
  [OTHER_RUN_ID]: '2026-11-13',
};
const RANGO_PRICE = 250;
const NO_COUNTS: StockTokenCounts = {
  listedOnEnabledChain: 0,
  onEnabledOrUnsupportedChain: 0,
  onDisabledChain: 0,
  listedWithRangoPrice: 0,
  listed: 0,
  listedWithAllMetadata: 0,
};
const FULL_RANGO_METADATA: RangoMetadata = {
  rangoSymbol: 'AAPLx',
  rangoDecimals: 18,
  rangoLogo: 'https://rango.test/aaplx.png',
};

type RangoMetadata = {
  rangoSymbol: string | null;
  rangoDecimals: number | null;
  rangoLogo: string | null;
};

type StockTokenGroup = {
  stockIssuer: 'xstocks' | 'bstocks';
  count: number;
  isListed: boolean;
  chainStatus: ChainStatus;
  hasRangoPrice: boolean;
  rangoMetadata?: RangoMetadata;
};

let findStockTokenCountsByRunId: typeof FindStockTokenCountsByRunId;
let pglite: PGlite;

beforeAll(async () => {
  vi.stubEnv('DATABASE_URL', TEST_DATABASE_URL);
  vi.resetModules();
  ({ findStockTokenCountsByRunId } =
    await import('src/app/api/runs/_lib/helpers'));
});

afterAll(() => {
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  pglite = await startTestDatabase();
});

async function storeRun(runId: string): Promise<StoredRun> {
  const scheduledDay = SCHEDULED_DAY_BY_RUN_ID[runId];

  return storeCoverageRun(pglite, {
    id: runId,
    scheduledAt: `${scheduledDay}T02:00:00.000Z`,
    executedAt: `${scheduledDay}T02:03:00.000Z`,
  });
}

async function storeRunWithStockTokens(
  runId: string,
  groups: StockTokenGroup[],
): Promise<void> {
  const run = await storeRun(runId);
  const stockTokens = groups.flatMap((group, groupIndex) =>
    Array.from({ length: group.count }, (_, index) => {
      const tokenNumber = index + 1;

      return {
        stockIssuer: group.stockIssuer,
        assetId: `asset-${groupIndex}-${tokenNumber}`,
        issuerNetwork: 'Ethereum',
        blockchain: 'ETH',
        address: `0x${groupIndex}-${tokenNumber}`,
        isListed: group.isListed,
        chainStatus: group.chainStatus,
        rangoPrice: group.hasRangoPrice ? RANGO_PRICE : null,
        ...group.rangoMetadata,
      };
    }),
  );
  await storeStockTokens(pglite, run, stockTokens);
}

describe('the Stock Token counts', () => {
  test('counts each Stock Issuer and the combined row of each Run', async () => {
    await storeRunWithStockTokens(RUN_ID, [
      {
        stockIssuer: 'xstocks',
        count: 8,
        isListed: true,
        chainStatus: 'enabled',
        hasRangoPrice: true,
      },
      {
        stockIssuer: 'xstocks',
        count: 1,
        isListed: true,
        chainStatus: 'enabled',
        hasRangoPrice: false,
      },
      {
        stockIssuer: 'xstocks',
        count: 1,
        isListed: false,
        chainStatus: 'enabled',
        hasRangoPrice: false,
      },
      {
        stockIssuer: 'bstocks',
        count: 3,
        isListed: true,
        chainStatus: 'enabled',
        hasRangoPrice: true,
      },
      {
        stockIssuer: 'bstocks',
        count: 1,
        isListed: false,
        chainStatus: 'enabled',
        hasRangoPrice: false,
      },
    ]);
    await storeRunWithStockTokens(OTHER_RUN_ID, [
      {
        stockIssuer: 'bstocks',
        count: 2,
        isListed: true,
        chainStatus: 'enabled',
        hasRangoPrice: true,
      },
    ]);

    const countsByRunId = await findStockTokenCountsByRunId([
      RUN_ID,
      OTHER_RUN_ID,
    ]);

    expect(countsByRunId).toEqual({
      [RUN_ID]: {
        xstocks: {
          listedOnEnabledChain: 9,
          onEnabledOrUnsupportedChain: 10,
          onDisabledChain: 0,
          listedWithRangoPrice: 8,
          listed: 9,
          listedWithAllMetadata: 0,
        },
        bstocks: {
          listedOnEnabledChain: 3,
          onEnabledOrUnsupportedChain: 4,
          onDisabledChain: 0,
          listedWithRangoPrice: 3,
          listed: 3,
          listedWithAllMetadata: 0,
        },
        combined: {
          listedOnEnabledChain: 12,
          onEnabledOrUnsupportedChain: 14,
          onDisabledChain: 0,
          listedWithRangoPrice: 11,
          listed: 12,
          listedWithAllMetadata: 0,
        },
      },
      [OTHER_RUN_ID]: {
        xstocks: NO_COUNTS,
        bstocks: {
          listedOnEnabledChain: 2,
          onEnabledOrUnsupportedChain: 2,
          onDisabledChain: 0,
          listedWithRangoPrice: 2,
          listed: 2,
          listedWithAllMetadata: 0,
        },
        combined: {
          listedOnEnabledChain: 2,
          onEnabledOrUnsupportedChain: 2,
          onDisabledChain: 0,
          listedWithRangoPrice: 2,
          listed: 2,
          listedWithAllMetadata: 0,
        },
      },
    });
  });

  test('counts Stock Tokens on disabled chains apart, and those on unsupported chains as not listed', async () => {
    await storeRunWithStockTokens(RUN_ID, [
      {
        stockIssuer: 'xstocks',
        count: 3,
        isListed: true,
        chainStatus: 'enabled',
        hasRangoPrice: true,
      },
      {
        stockIssuer: 'xstocks',
        count: 2,
        isListed: true,
        chainStatus: 'disabled',
        hasRangoPrice: false,
      },
      {
        stockIssuer: 'bstocks',
        count: 4,
        isListed: false,
        chainStatus: 'unsupported',
        hasRangoPrice: false,
      },
    ]);

    const countsByRunId = await findStockTokenCountsByRunId([RUN_ID]);

    expect(countsByRunId[RUN_ID]).toMatchObject({
      xstocks: {
        listedOnEnabledChain: 3,
        onEnabledOrUnsupportedChain: 3,
        onDisabledChain: 2,
      },
      bstocks: {
        listedOnEnabledChain: 0,
        onEnabledOrUnsupportedChain: 4,
        onDisabledChain: 0,
      },
      combined: {
        listedOnEnabledChain: 3,
        onEnabledOrUnsupportedChain: 7,
        onDisabledChain: 2,
      },
    });
  });

  test('counts a listed Stock Token as having all Rango metadata only with a symbol, decimals and a logo, where 0 decimals count and a blank symbol or logo does not', async () => {
    const listedXStocks = {
      stockIssuer: 'xstocks',
      count: 1,
      isListed: true,
      chainStatus: 'enabled',
      hasRangoPrice: true,
    } satisfies StockTokenGroup;
    await storeRunWithStockTokens(RUN_ID, [
      { ...listedXStocks, count: 2, rangoMetadata: FULL_RANGO_METADATA },
      {
        ...listedXStocks,
        rangoMetadata: { ...FULL_RANGO_METADATA, rangoDecimals: 0 },
      },
      ...[null, '', ' \t\n'].map((rangoSymbol) => ({
        ...listedXStocks,
        rangoMetadata: { ...FULL_RANGO_METADATA, rangoSymbol },
      })),
      {
        ...listedXStocks,
        rangoMetadata: { ...FULL_RANGO_METADATA, rangoDecimals: null },
      },
      ...[null, '', '   '].map((rangoLogo) => ({
        ...listedXStocks,
        rangoMetadata: { ...FULL_RANGO_METADATA, rangoLogo },
      })),
      {
        ...listedXStocks,
        isListed: false,
        rangoMetadata: FULL_RANGO_METADATA,
      },
      {
        ...listedXStocks,
        stockIssuer: 'bstocks',
        rangoMetadata: FULL_RANGO_METADATA,
      },
    ]);

    const countsByRunId = await findStockTokenCountsByRunId([RUN_ID]);

    expect(countsByRunId[RUN_ID]).toMatchObject({
      xstocks: { listed: 10, listedWithAllMetadata: 3 },
      bstocks: { listed: 1, listedWithAllMetadata: 1 },
      combined: { listed: 11, listedWithAllMetadata: 4 },
    });
  });

  test('gives zero counts to a Run that recorded no Stock Tokens', async () => {
    await storeRun(RUN_ID);

    const countsByRunId = await findStockTokenCountsByRunId([RUN_ID]);

    expect(countsByRunId).toEqual({
      [RUN_ID]: { xstocks: NO_COUNTS, bstocks: NO_COUNTS, combined: NO_COUNTS },
    });
  });

  test('finds no counts for no Run ids', async () => {
    await storeRun(RUN_ID);

    const countsByRunId = await findStockTokenCountsByRunId([]);

    expect(countsByRunId).toEqual({});
  });
});
