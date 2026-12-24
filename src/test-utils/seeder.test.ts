import type { PGlite } from '@electric-sql/pglite';

import { beforeEach, describe, expect, test } from 'vitest';

import { startTestDatabase } from 'src/test-utils/database';
import {
  storeCoverageRun,
  storeNativeCoins,
  storeQuotesRun,
  storeStockTokens,
} from 'src/test-utils/seeder';

const COVERAGE_RUN_ID = 'exec_coverage_2026_11_14';
const QUOTES_RUN_ID = 'exec_quotes_2026_11_14_pm';
const QUOTES_RUN_TEST_CASE_COUNT = 7;
const ETH_DECIMALS = 18;
const ETH_PRICE = 3105.42;

let pglite: PGlite;

beforeEach(async () => {
  pglite = await startTestDatabase();
});

describe('the test seeder', () => {
  test('stores a planned quotes Run with its coverage Run id and Test Case count', async () => {
    await storeCoverageRun(pglite, {
      id: COVERAGE_RUN_ID,
      scheduledAt: '2026-11-14T02:00:00.000Z',
    });

    await storeQuotesRun(pglite, {
      id: QUOTES_RUN_ID,
      scheduledAt: '2026-11-14T14:00:00.000Z',
      coverageRunId: COVERAGE_RUN_ID,
      testCaseCount: QUOTES_RUN_TEST_CASE_COUNT,
    });

    const { rows } = await pglite.query(
      `select kind, coverage_run_id, test_case_count
       from run join quotes_run on quotes_run.id = run.id where run.id = $1`,
      [QUOTES_RUN_ID],
    );
    expect(rows).toEqual([
      {
        kind: 'quotes',
        coverage_run_id: COVERAGE_RUN_ID,
        test_case_count: QUOTES_RUN_TEST_CASE_COUNT,
      },
    ]);
  });

  test("stores a coverage Run's Stock Tokens with their Stock Issuer as their source", async () => {
    const coverageRun = await storeCoverageRun(pglite, {
      id: COVERAGE_RUN_ID,
      scheduledAt: '2026-11-14T02:00:00.000Z',
      executedAt: '2026-11-14T02:03:00.000Z',
    });

    await storeStockTokens(pglite, coverageRun, [
      {
        stockIssuer: 'bstocks',
        assetId: 'AAPLb',
        issuerNetwork: 'ink',
        blockchain: null,
        address: '0x1111111111111111111111111111111111111111',
        isListed: false,
        chainStatus: 'unsupported',
        rangoPrice: null,
      },
    ]);

    const { rows } = await pglite.query(
      `select coverage_run_id, asset_id, source, fetched_at from stock_coverage`,
    );
    expect(rows).toEqual([
      {
        coverage_run_id: COVERAGE_RUN_ID,
        asset_id: 'AAPLb',
        source: 'bstocks',
        fetched_at: new Date('2026-11-14T02:03:00.000Z'),
      },
    ]);
  });

  test('stores the current Native Coins with a null address, sourced from Rango', async () => {
    const coverageRun = await storeCoverageRun(pglite, {
      id: COVERAGE_RUN_ID,
      scheduledAt: '2026-11-14T02:00:00.000Z',
      executedAt: '2026-11-14T02:03:00.000Z',
    });

    await storeNativeCoins(pglite, coverageRun, [
      {
        blockchain: 'ETH',
        symbol: 'ETH',
        decimals: ETH_DECIMALS,
        rangoPrice: ETH_PRICE,
      },
    ]);

    const { rows } = await pglite.query(
      `select blockchain, address, symbol, decimals, rango_price, source,
         fetched_at
       from source_token`,
    );
    expect(rows).toEqual([
      {
        blockchain: 'ETH',
        address: null,
        symbol: 'ETH',
        decimals: ETH_DECIMALS,
        rango_price: ETH_PRICE,
        source: 'rango',
        fetched_at: new Date('2026-11-14T02:03:00.000Z'),
      },
    ]);
  });
});
