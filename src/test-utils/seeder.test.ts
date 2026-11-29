import type { PGlite } from '@electric-sql/pglite';

import { beforeEach, describe, expect, test } from 'vitest';

import { startTestDatabase } from 'src/test-utils/database';
import { storeCoverageRun, storeStockTokens } from 'src/test-utils/seeder';

const COVERAGE_RUN_ID = 'exec_coverage_2026_11_14';

let pglite: PGlite;

beforeEach(async () => {
  pglite = await startTestDatabase();
});

describe('the test seeder', () => {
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
});
