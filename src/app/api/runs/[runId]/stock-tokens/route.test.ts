import type { PGlite } from '@electric-sql/pglite';
import type { GET as StockTokensGet } from 'src/app/api/runs/[runId]/stock-tokens/route';

import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { HTTP_NOT_FOUND, HTTP_OK } from 'src/constants/mod';
import {
  startTestDatabase,
  storeCoverageRun,
  storeQuotesRun,
  storeStockTokens,
  TEST_DATABASE_URL,
} from 'src/test-utils/mod';

const TSLAX_RANGO_PRICE = 431.25;
const TSLAX_RANGO_DECIMALS = 0;
const TSLAX_RANGO_LOGO = 'https://rango.test/logos/tslax.png';
const SEEDED_RUN_ID = 'exec_coverage_2026_11_14';
const OTHER_RUN_ID = 'exec_coverage_2026_11_13';
const QUOTES_RUN_ID = 'exec_quotes_2026_11_14';
const QUOTES_RUN_TEST_CASE_COUNT = 6;

let GET: typeof StockTokensGet;
let pglite: PGlite;

beforeAll(async () => {
  vi.stubEnv('DATABASE_URL', TEST_DATABASE_URL);
  vi.resetModules();
  ({ GET } = await import('src/app/api/runs/[runId]/stock-tokens/route'));
});

afterAll(() => {
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  pglite = await startTestDatabase();
});

async function fetchStockTokens(runId: string): Promise<Response> {
  return GET(new Request(`https://scout.test/api/runs/${runId}/stock-tokens`), {
    params: Promise.resolve({ runId }),
  });
}

describe('the Run Stock Tokens endpoint', () => {
  test("returns every field of the Run's Stock Tokens, priced and unpriced, with their Rango metadata, xStocks first, and none from other Runs", async () => {
    const seededRun = await storeCoverageRun(pglite, {
      id: SEEDED_RUN_ID,
      scheduledAt: '2026-11-14T02:00:00.000Z',
    });
    const otherRun = await storeCoverageRun(pglite, {
      id: OTHER_RUN_ID,
      scheduledAt: '2026-11-13T02:00:00.000Z',
    });
    await storeStockTokens(pglite, seededRun, [
      {
        stockIssuer: 'xstocks',
        assetId: 'TSLAx',
        issuerNetwork: 'solana',
        blockchain: 'SOLANA',
        address: 'XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB',
        isListed: true,
        chainStatus: 'enabled',
        rangoPrice: TSLAX_RANGO_PRICE,
        rangoSymbol: 'TSLAx',
        rangoDecimals: TSLAX_RANGO_DECIMALS,
        rangoLogo: TSLAX_RANGO_LOGO,
      },
      {
        stockIssuer: 'bstocks',
        assetId: 'AAPLb',
        issuerNetwork: 'ink',
        blockchain: null,
        address: '0x1111111111111111111111111111111111111111',
        isListed: false,
        chainStatus: 'unsupported',
        rangoPrice: null,
        rangoSymbol: null,
        rangoDecimals: null,
        rangoLogo: null,
      },
    ]);
    await storeStockTokens(pglite, otherRun, [
      {
        stockIssuer: 'xstocks',
        assetId: 'NVDAx',
        issuerNetwork: 'solana',
        blockchain: 'SOLANA',
        address: 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh',
        isListed: true,
        chainStatus: 'enabled',
        rangoPrice: null,
      },
    ]);

    const response = await fetchStockTokens(SEEDED_RUN_ID);

    expect(response.status).toBe(HTTP_OK);
    expect(await response.json()).toEqual({
      stockTokens: [
        {
          stockIssuer: 'xstocks',
          assetId: 'TSLAx',
          issuerNetwork: 'solana',
          blockchain: 'SOLANA',
          address: 'XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB',
          isListed: true,
          chainStatus: 'enabled',
          rangoPrice: TSLAX_RANGO_PRICE,
          rangoSymbol: 'TSLAx',
          rangoDecimals: TSLAX_RANGO_DECIMALS,
          rangoLogo: TSLAX_RANGO_LOGO,
        },
        {
          stockIssuer: 'bstocks',
          assetId: 'AAPLb',
          issuerNetwork: 'ink',
          blockchain: null,
          address: '0x1111111111111111111111111111111111111111',
          isListed: false,
          chainStatus: 'unsupported',
          rangoPrice: null,
          rangoSymbol: null,
          rangoDecimals: null,
          rangoLogo: null,
        },
      ],
    });
  });

  test('answers a Run with no Stock Tokens with an empty list', async () => {
    await storeCoverageRun(pglite, {
      id: SEEDED_RUN_ID,
      scheduledAt: '2026-11-14T02:00:00.000Z',
    });

    const response = await fetchStockTokens(SEEDED_RUN_ID);

    expect(response.status).toBe(HTTP_OK);
    expect(await response.json()).toEqual({
      stockTokens: [],
    });
  });

  test('answers an unknown Run with a 404', async () => {
    await storeCoverageRun(pglite, {
      id: OTHER_RUN_ID,
      scheduledAt: '2026-11-13T02:00:00.000Z',
    });

    const response = await fetchStockTokens('exec_unknown');

    expect(response.status).toBe(HTTP_NOT_FOUND);
    expect(await response.json()).toMatchObject({ error: expect.any(String) });
  });

  test('answers a quotes Run with a 404', async () => {
    await storeCoverageRun(pglite, {
      id: SEEDED_RUN_ID,
      scheduledAt: '2026-11-14T02:00:00.000Z',
    });
    await storeQuotesRun(pglite, {
      id: QUOTES_RUN_ID,
      scheduledAt: '2026-11-14T03:00:00.000Z',
      coverageRunId: SEEDED_RUN_ID,
      testCaseCount: QUOTES_RUN_TEST_CASE_COUNT,
    });

    const response = await fetchStockTokens(QUOTES_RUN_ID);

    expect(response.status).toBe(HTTP_NOT_FOUND);
    expect(await response.json()).toMatchObject({ error: expect.any(String) });
  });
});
