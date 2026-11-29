import type { PGlite } from '@electric-sql/pglite';
import type { GET as RunsGet } from 'src/app/api/runs/route';
import type { RunsPage } from 'src/types/mod';

import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { HTTP_BAD_REQUEST, HTTP_OK } from 'src/constants/mod';
import {
  startTestDatabase,
  storeCoverageRun,
  storeStockTokens,
  TEST_DATABASE_URL,
} from 'src/test-utils/mod';

const DAY_MS = 86_400_000;
const FIRST_SCHEDULED_AT_MS = Date.parse('2026-10-01T02:00:00.000Z');
const RUN_DURATION_MS = 180_000;
const RUN_COUNT_OVER_THREE_PAGES = 23;
const RUN_IDS_BY_PAGE_OF_23_RUNS: ReadonlyArray<[string, string[]]> = [
  [
    '1',
    [
      'exec_coverage_day_22',
      'exec_coverage_day_21',
      'exec_coverage_day_20',
      'exec_coverage_day_19',
      'exec_coverage_day_18',
      'exec_coverage_day_17',
      'exec_coverage_day_16',
      'exec_coverage_day_15',
      'exec_coverage_day_14',
      'exec_coverage_day_13',
    ],
  ],
  [
    '2',
    [
      'exec_coverage_day_12',
      'exec_coverage_day_11',
      'exec_coverage_day_10',
      'exec_coverage_day_9',
      'exec_coverage_day_8',
      'exec_coverage_day_7',
      'exec_coverage_day_6',
      'exec_coverage_day_5',
      'exec_coverage_day_4',
      'exec_coverage_day_3',
    ],
  ],
  ['3', ['exec_coverage_day_2', 'exec_coverage_day_1', 'exec_coverage_day_0']],
  ['4', []],
];
const BAD_QUERIES: ReadonlyArray<[string, string]> = [
  ['an unknown category', 'category=listings&page=1'],
  ['a missing category', 'page=1'],
  ['a missing page', 'category=coverage'],
  ['an empty page', 'category=coverage&page='],
  ['page zero', 'category=coverage&page=0'],
  ['a negative page', 'category=coverage&page=-1'],
  ['a fractional page', 'category=coverage&page=1.5'],
  ['a non-numeric page', 'category=coverage&page=two'],
];
const RUNS_URL = 'https://scout.test/api/runs';

let GET: typeof RunsGet;
let pglite: PGlite;

beforeAll(async () => {
  vi.stubEnv('DATABASE_URL', TEST_DATABASE_URL);
  vi.resetModules();
  ({ GET } = await import('src/app/api/runs/route'));
});

afterAll(() => {
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  pglite = await startTestDatabase();
});

function getScheduledAtOfDay(day: number): string {
  return new Date(FIRST_SCHEDULED_AT_MS + day * DAY_MS).toISOString();
}

async function storeOneCoverageRunPerDay(runCount: number): Promise<string[]> {
  const runIds: string[] = [];
  for (let day = 0; day < runCount; day += 1) {
    const runId = `exec_coverage_day_${day}`;
    await storeCoverageRun(pglite, {
      id: runId,
      scheduledAt: getScheduledAtOfDay(day),
      executedAt: new Date(
        Date.parse(getScheduledAtOfDay(day)) + RUN_DURATION_MS,
      ).toISOString(),
    });
    runIds.push(runId);
  }

  return runIds;
}

async function fetchRuns(query: string): Promise<Response> {
  return GET(new Request(`${RUNS_URL}?${query}`));
}

describe('the Runs list endpoint', () => {
  test('lists Coverage Runs newest first by scheduled time', async () => {
    await storeCoverageRun(pglite, {
      id: 'exec_coverage_2026_11_13',
      scheduledAt: '2026-11-13T02:00:00.000Z',
      executedAt: '2026-11-13T02:03:10.000Z',
    });
    await storeCoverageRun(pglite, {
      id: 'exec_coverage_2026_11_14',
      scheduledAt: '2026-11-14T02:00:00.000Z',
      executedAt: '2026-11-14T02:04:20.000Z',
    });
    await storeCoverageRun(pglite, {
      id: 'exec_coverage_2026_11_12',
      scheduledAt: '2026-11-12T02:00:00.000Z',
      executedAt: '2026-11-12T02:02:30.000Z',
    });

    const response = await fetchRuns('category=coverage&page=1');

    expect(response.status).toBe(HTTP_OK);
    expect(await response.json()).toMatchObject({
      runs: [
        {
          runId: 'exec_coverage_2026_11_14',
          scheduledAt: '2026-11-14T02:00:00.000Z',
          executedAt: '2026-11-14T02:04:20.000Z',
        },
        {
          runId: 'exec_coverage_2026_11_13',
          scheduledAt: '2026-11-13T02:00:00.000Z',
          executedAt: '2026-11-13T02:03:10.000Z',
        },
        {
          runId: 'exec_coverage_2026_11_12',
          scheduledAt: '2026-11-12T02:00:00.000Z',
          executedAt: '2026-11-12T02:02:30.000Z',
        },
      ],
      totalRuns: 3,
    });
  });

  test('serves the Stock Token counts of each Run from its stored Stock Tokens', async () => {
    const coverageRun = await storeCoverageRun(pglite, {
      id: 'exec_coverage_2026_11_14',
      scheduledAt: '2026-11-14T02:00:00.000Z',
      executedAt: '2026-11-14T02:04:20.000Z',
    });
    await storeCoverageRun(pglite, {
      id: 'exec_coverage_2026_11_13',
      scheduledAt: '2026-11-13T02:00:00.000Z',
      executedAt: '2026-11-13T02:03:10.000Z',
    });
    await storeStockTokens(pglite, coverageRun, [
      {
        stockIssuer: 'xstocks',
        assetId: '0xaapl',
        issuerNetwork: 'Ethereum',
        blockchain: 'ETH',
        address: '0xaapl',
        isListed: true,
        chainStatus: 'enabled',
        rangoPrice: 230,
      },
      {
        stockIssuer: 'xstocks',
        assetId: '0xtsla',
        issuerNetwork: 'Ethereum',
        blockchain: 'ETH',
        address: '0xtsla',
        isListed: true,
        chainStatus: 'enabled',
        rangoPrice: null,
      },
      {
        stockIssuer: 'bstocks',
        assetId: '0xmsft',
        issuerNetwork: 'Ethereum',
        blockchain: 'ETH',
        address: '0xmsft',
        isListed: false,
        chainStatus: 'enabled',
        rangoPrice: null,
      },
      {
        stockIssuer: 'bstocks',
        assetId: '0xnvda',
        issuerNetwork: 'Ethereum',
        blockchain: 'ETH',
        address: '0xnvda',
        isListed: false,
        chainStatus: 'disabled',
        rangoPrice: null,
      },
    ]);

    const response = await fetchRuns('category=coverage&page=1');

    expect(response.status).toBe(HTTP_OK);
    const runsPage: RunsPage = await response.json();
    expect(runsPage.runs[0]?.stockTokenCountsByScope).toEqual({
      xstocks: {
        listedOnEnabledChain: 2,
        onEnabledOrUnsupportedChain: 2,
        onDisabledChain: 0,
        listedWithRangoPrice: 1,
        listed: 2,
        listedWithAllMetadata: 0,
      },
      bstocks: {
        listedOnEnabledChain: 0,
        onEnabledOrUnsupportedChain: 1,
        onDisabledChain: 1,
        listedWithRangoPrice: 0,
        listed: 0,
        listedWithAllMetadata: 0,
      },
      combined: {
        listedOnEnabledChain: 2,
        onEnabledOrUnsupportedChain: 3,
        onDisabledChain: 1,
        listedWithRangoPrice: 1,
        listed: 2,
        listedWithAllMetadata: 0,
      },
    });
    expect(runsPage.runs[1]).toMatchObject({
      runId: 'exec_coverage_2026_11_13',
      stockTokenCountsByScope: {
        xstocks: { onEnabledOrUnsupportedChain: 0, listed: 0 },
        bstocks: { onEnabledOrUnsupportedChain: 0, listed: 0 },
        combined: { onEnabledOrUnsupportedChain: 0, listed: 0 },
      },
    });
  });

  test.each(RUN_IDS_BY_PAGE_OF_23_RUNS)(
    'serves page %s of 23 Coverage Runs with its Runs and a total of 23',
    async (page, runIdsOnPage) => {
      await storeOneCoverageRunPerDay(RUN_COUNT_OVER_THREE_PAGES);

      const response = await fetchRuns(`category=coverage&page=${page}`);

      expect(response.status).toBe(HTTP_OK);
      const runsPage: RunsPage = await response.json();
      expect(runsPage.totalRuns).toBe(RUN_COUNT_OVER_THREE_PAGES);
      expect(runsPage.runs.map(({ runId }) => runId)).toEqual(runIdsOnPage);
    },
  );

  test.each(BAD_QUERIES)('rejects %s with a 400', async (_case, query) => {
    const response = await fetchRuns(query);

    expect(response.status).toBe(HTTP_BAD_REQUEST);
    expect(await response.json()).toMatchObject({ error: expect.any(String) });
  });
});
