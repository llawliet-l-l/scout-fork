import type { PGlite } from '@electric-sql/pglite';
import type { MessageMetadata } from '@vercel/queue';
import type { ScheduleQueueMessage } from '@vercel/schedules';
import type {
  BlockchainMeta,
  CompactToken as RangoCompactToken,
  TransactionType,
} from 'rango-sdk';
import type { recordCoverageRun as RecordCoverageRun } from 'src/app/api/queues/coverage-daily/_lib/helpers';
import type { startQuotesRun as StartQuotesRun } from 'src/app/api/queues/quotes-daily/_lib/helpers';
import type { QuotesTokenMessage, TestCase } from 'src/services/quotesRuns/mod';
import type { QueueMessage, XStocksDeployment } from 'src/test-utils/mod';

import { http, HttpResponse } from 'msw';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { QUOTE_CONFIG } from 'src/constants/mod';
import {
  buildBStocksStockList,
  serveBStocksStockList,
  serveQueueBatchSends,
  server,
  serveXStocksStockList,
  startTestDatabase,
  TEST_DATABASE_URL,
  TEST_OIDC_TOKEN,
} from 'src/test-utils/mod';

const QUOTES_EXECUTION_ID = 'exec_quotes_2026_11_14_03';
const QUOTES_SCHEDULED_AT = '2026-11-14T03:00:00.000Z';
const COVERAGE_EXECUTION_ID = 'exec_coverage_2026_11_14';
const COVERAGE_SCHEDULED_AT = '2026-11-14T02:00:00.000Z';
const QUOTES_TOKEN_TOPIC = 'quotes-token';
const NO_COVERAGE_RUN_ERROR = 'A quotes Run needs a coverage Run to plan from';
const RANGO_API_KEY = 'test-rango-api-key';
const RANGO_API_BASE_URL = 'https://rango.test';
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const WEEK_MS = 604_800_000;
const STALE_COVERAGE_AGE_MS = 172_800_000;
const MANY_TOKENS = 40;
const FEW_TOKENS = 3;
const TEST_CASES_PER_MESSAGE = QUOTE_CONFIG.testCasesPerMessage;
const EVM_ADDRESS_HEX_LENGTH = 40;
const HEX_RADIX = 16;
const ETH_PRICE = 3105.42;
const SOLANA_PRICE = 151.07;
const BSC_PRICE = 612.5;
const STOCK_PRICE = 229.35;
const ETH_USDC_ADDRESS = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';

type CompactToken = Omit<RangoCompactToken, 'a'> &
  Partial<Pick<RangoCompactToken, 'a'>>;

type MetadataBlockchain = Pick<BlockchainMeta, 'name' | 'enabled'> & {
  type: `${TransactionType}`;
};

type StockDeployment = XStocksDeployment & {
  isListed: boolean;
  rangoAddress?: string;
};

type CoverageRunFixture = {
  executionId: string;
  scheduledAt: string;
  deployments: ReadonlyArray<StockDeployment>;
  nativeCoins?: ReadonlyArray<CompactToken>;
  isBStocksDown?: boolean;
};

type PlannedTestCase = {
  sourceBlockchain: string;
  sourceAddress: string | null;
  destinationBlockchain: string;
  destinationAddress: string;
};

const BLOCKCHAINS: ReadonlyArray<MetadataBlockchain> = [
  { name: 'ETH', type: 'EVM', enabled: true },
  { name: 'BSC', type: 'EVM', enabled: true },
  { name: 'SOLANA', type: 'SOLANA', enabled: true },
  { name: 'ARBITRUM', type: 'EVM', enabled: true },
  { name: 'MONAD', type: 'EVM', enabled: false },
];

function buildNativeCoin(
  blockchain: string,
  symbol: string,
  price: number | null,
): CompactToken {
  return {
    b: blockchain,
    s: symbol,
    d: 18,
    i: `https://rango.test/${symbol}.png`,
    ...(price === null ? {} : { p: price }),
  };
}

function buildStablecoin(
  blockchain: string,
  symbol: string,
  address: string,
  price: number | null,
): CompactToken {
  return {
    b: blockchain,
    a: address,
    s: symbol,
    d: 6,
    i: `https://rango.test/${symbol}.png`,
    ...(price === null ? {} : { p: price }),
  };
}

const ETH_USDC = buildStablecoin('ETH', 'USDC', ETH_USDC_ADDRESS, 1);

const ETH_NATIVE_COIN = buildNativeCoin('ETH', 'ETH', ETH_PRICE);

const PRICED_NATIVE_COINS: ReadonlyArray<CompactToken> = [
  ETH_NATIVE_COIN,
  buildNativeCoin('BSC', 'BNB', BSC_PRICE),
  buildNativeCoin('SOLANA', 'SOL', SOLANA_PRICE),
];

let startQuotesRun: typeof StartQuotesRun;
let recordCoverageRun: typeof RecordCoverageRun;
let pglite: PGlite;

beforeAll(async () => {
  vi.stubEnv('DATABASE_URL', TEST_DATABASE_URL);
  vi.stubEnv('RANGO_API_KEY', RANGO_API_KEY);
  vi.stubEnv('RANGO_API_BASE_URL', RANGO_API_BASE_URL);
  vi.stubEnv('VERCEL_OIDC_TOKEN', TEST_OIDC_TOKEN);
  vi.stubEnv('VERCEL_REGION', 'fra1');
  vi.stubEnv('VERCEL_DEPLOYMENT_ID', 'dpl_test');
  vi.resetModules();
  ({ startQuotesRun } =
    await import('src/app/api/queues/quotes-daily/_lib/helpers'));
  ({ recordCoverageRun } =
    await import('src/app/api/queues/coverage-daily/_lib/helpers'));
});

afterAll(() => {
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  pglite = await startTestDatabase();
});

function getScheduledAtAfter(scheduledAt: string, elapsedMs: number): string {
  return new Date(Date.parse(scheduledAt) + elapsedMs).toISOString();
}

function buildEvmAddress(index: number, series: string): string {
  return `0x${series}${index
    .toString(HEX_RADIX)
    .padStart(EVM_ADDRESS_HEX_LENGTH - series.length, '0')}`;
}

function buildDeployment(
  network: string,
  address: string,
  isListed = true,
): StockDeployment {
  return { address, network, chainId: null, isListed };
}

function buildEthereumDeployments(
  count: number,
  series = '1',
): StockDeployment[] {
  return Array.from({ length: count }, (_value, index) =>
    buildDeployment('Ethereum', buildEvmAddress(index, series)),
  );
}

const RANGO_CHAIN_BY_NETWORK: Readonly<Record<string, string | null>> = {
  Ethereum: 'ETH',
  BinanceSmartChain: 'BSC',
  Solana: 'SOLANA',
  Arbitrum: 'ARBITRUM',
  Monad: 'MONAD',
  Mantle: null,
};

async function storeCoverageRun({
  executionId,
  scheduledAt,
  deployments,
  nativeCoins = PRICED_NATIVE_COINS,
  isBStocksDown = false,
}: CoverageRunFixture): Promise<void> {
  const listedTokens = deployments.flatMap(
    ({ network, address, isListed, rangoAddress }): CompactToken[] => {
      const blockchain = RANGO_CHAIN_BY_NETWORK[network] ?? null;
      return isListed && blockchain !== null
        ? [
            {
              b: blockchain,
              a: rangoAddress ?? address,
              s: 'STOCKx',
              d: 18,
              i: 'https://rango.test/stock.png',
              p: STOCK_PRICE,
            },
          ]
        : [];
    },
  );
  server.use(
    http.get(`${RANGO_API_BASE_URL}/meta/compact`, () =>
      HttpResponse.json({
        blockchains: BLOCKCHAINS,
        tokens: [...nativeCoins, ...listedTokens],
        popularTokens: [],
        swappers: [],
      }),
    ),
  );
  serveBStocksStockList(
    isBStocksDown
      ? { code: '100001', success: false }
      : buildBStocksStockList([]),
  );
  serveXStocksStockList([
    deployments.map((deployment, index) => ({
      id: `asset-${index}`,
      name: `Stock ${index}`,
      symbol: 'STOCKx',
      deployments: [
        {
          address: deployment.address,
          network: deployment.network,
          chainId: deployment.chainId,
        },
      ],
    })),
  ]);
  await recordCoverageRun(
    buildScheduleMessage(executionId, 'coverage-daily', scheduledAt),
    buildMessageMetadata('coverage-daily', scheduledAt),
  );
}

function buildScheduleMessage(
  executionId: string,
  name: string,
  scheduledAt: string,
): ScheduleQueueMessage {
  return {
    scheduleId: `sched_${name}`,
    executionId,
    name,
    namespace: 'scout',
    scheduledAt,
    expression: name === 'coverage-daily' ? '0 2 * * *' : '0 3 * * *',
    source: 'static',
  };
}

function buildMessageMetadata(
  topicName: string,
  scheduledAt: string,
  messageId = `msg_${topicName}`,
): MessageMetadata {
  return {
    messageId,
    deliveryCount: 1,
    createdAt: new Date(scheduledAt),
    expiresAt: new Date(Date.parse(scheduledAt) + DAY_MS),
    topicName,
    consumerGroup: topicName,
    region: 'fra1',
  };
}

async function runQuotes(
  scheduledAt = QUOTES_SCHEDULED_AT,
  executionId = QUOTES_EXECUTION_ID,
): Promise<void> {
  await startQuotesRun(
    buildScheduleMessage(executionId, 'quotes-daily', scheduledAt),
    buildMessageMetadata('quotes-daily', scheduledAt),
  );
}

async function findQuotesRuns(): Promise<Record<string, unknown>[]> {
  const { rows } = await pglite.query<Record<string, unknown>>(
    `select run.id, kind, scheduled_at, executed_at, coverage_run_id,
       test_case_count
     from run left join quotes_run on quotes_run.id = run.id
     where kind = 'quotes' order by scheduled_at`,
  );

  return rows;
}

async function findRunIds(): Promise<string[]> {
  const { rows } = await pglite.query<{ id: string }>('select id from run');

  return rows.map(({ id }) => id);
}

function getSentMessages(sends: QueueMessage[][]): QueueMessage[] {
  return sends.flat();
}

function getSentTestCases(sends: QueueMessage[][]): PlannedTestCase[] {
  return getSentEntries(sends).map(
    ({
      sourceBlockchain,
      sourceAddress,
      destinationBlockchain,
      destinationAddress,
    }) => ({
      sourceBlockchain,
      sourceAddress,
      destinationBlockchain,
      destinationAddress,
    }),
  );
}

function getSentEntries(sends: QueueMessage[][]): TestCase[] {
  return getSentMessages(sends).flatMap(
    ({ payload }) => (payload as QuotesTokenMessage).testCases,
  );
}

function getSentDestinations(sends: QueueMessage[][]): string[] {
  return getSentTestCases(sends).map(
    ({ destinationBlockchain, destinationAddress }) =>
      `${destinationBlockchain}:${destinationAddress}`,
  );
}

describe('quotes run coverage', () => {
  test('rejects the run, records nothing and sends nothing when no coverage run exists', async () => {
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await expect(runQuotes()).rejects.toThrow(NO_COVERAGE_RUN_ERROR);

    expect(await findRunIds()).toEqual([]);
    expect(sends).toEqual([]);
  });

  test('rejects the run when the only coverage run failed before it was recorded', async () => {
    await expect(
      storeCoverageRun({
        executionId: COVERAGE_EXECUTION_ID,
        scheduledAt: COVERAGE_SCHEDULED_AT,
        deployments: buildEthereumDeployments(MANY_TOKENS),
        isBStocksDown: true,
      }),
    ).rejects.toThrow();
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await expect(runQuotes()).rejects.toThrow(NO_COVERAGE_RUN_ERROR);

    expect(await findRunIds()).toEqual([]);
    expect(sends).toEqual([]);
  });

  test('plans from the latest completed coverage run and points the quotes run at it', async () => {
    const latestDeployments = buildEthereumDeployments(MANY_TOKENS, '3');
    await storeCoverageRun({
      executionId: 'exec_coverage_2026_11_12',
      scheduledAt: '2026-11-12T02:00:00.000Z',
      deployments: buildEthereumDeployments(MANY_TOKENS, '4'),
    });
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: latestDeployments,
    });
    await storeCoverageRun({
      executionId: 'exec_coverage_2026_11_13',
      scheduledAt: '2026-11-13T02:00:00.000Z',
      deployments: buildEthereumDeployments(MANY_TOKENS, '5'),
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await runQuotes();

    expect(await findQuotesRuns()).toEqual([
      expect.objectContaining({ coverage_run_id: COVERAGE_EXECUTION_ID }),
    ]);
    const latestDestinations = latestDeployments.map(
      ({ address }) => `ETH:${address}`,
    );
    expect(getSentDestinations(sends).length).toBeGreaterThan(0);
    for (const destination of getSentDestinations(sends)) {
      expect(latestDestinations).toContain(destination);
    }
  });

  const COVERAGE_AGE_CASES: ReadonlyArray<[string, number, boolean]> = [
    ['an hour old', HOUR_MS, false],
    ['just under 48 hours old', STALE_COVERAGE_AGE_MS - 1, false],
    ['exactly 48 hours old', STALE_COVERAGE_AGE_MS, false],
    ['just over 48 hours old', STALE_COVERAGE_AGE_MS + 1, true],
    ['a week old', WEEK_MS, true],
  ];

  test.each(COVERAGE_AGE_CASES)(
    'logs stale coverage by its age when the coverage is %s, and still plans and sends',
    async (_age, ageMs, isStale) => {
      const coverageScheduledAt = getScheduledAtAfter(
        QUOTES_SCHEDULED_AT,
        -ageMs,
      );
      await storeCoverageRun({
        executionId: COVERAGE_EXECUTION_ID,
        scheduledAt: coverageScheduledAt,
        deployments: buildEthereumDeployments(MANY_TOKENS),
      });
      const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

      await runQuotes();

      const staleCoverageWarnings = warn.mock.calls.filter(
        ([warning]) => warning === 'Planned a quotes Run from stale coverage',
      );
      expect(staleCoverageWarnings).toEqual(
        isStale
          ? [
              [
                'Planned a quotes Run from stale coverage',
                {
                  quotesRunId: QUOTES_EXECUTION_ID,
                  coverageRunId: COVERAGE_EXECUTION_ID,
                  coverageScheduledAt,
                  quoteScheduledAt: QUOTES_SCHEDULED_AT,
                },
              ],
            ]
          : [],
      );
      expect(getSentTestCases(sends).length).toBeGreaterThan(0);
      warn.mockRestore();
    },
  );
});

describe('quotes run record', () => {
  test('keys the run by the execution id and records its kind, schedule, coverage run, source and fetch time', async () => {
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: buildEthereumDeployments(MANY_TOKENS),
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);
    const runStartedAt = Date.now();

    await runQuotes();

    const [quotesRun] = await findQuotesRuns();
    expect(quotesRun).toEqual({
      id: QUOTES_EXECUTION_ID,
      kind: 'quotes',
      scheduled_at: new Date(QUOTES_SCHEDULED_AT),
      executed_at: expect.any(Date),
      coverage_run_id: COVERAGE_EXECUTION_ID,
      test_case_count: getSentTestCases(sends).length,
    });
    expect((quotesRun?.executed_at as Date).getTime()).toBeGreaterThanOrEqual(
      runStartedAt,
    );
  });

  test('rejects a duplicate delivery of a recorded run, changing nothing and sending nothing', async () => {
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: buildEthereumDeployments(TEST_CASES_PER_MESSAGE * 2 + 1),
    });
    serveQueueBatchSends(QUOTES_TOKEN_TOPIC);
    await runQuotes();
    const firstRuns = await findQuotesRuns();
    const secondSends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await expect(runQuotes()).rejects.toMatchObject({ constraint: 'run_pkey' });

    expect(await findQuotesRuns()).toEqual(firstRuns);
    expect(secondSends).toEqual([]);
  });

  test('records only the Test Cases it planned as the Test Case count, not the Native Coin Test Cases it skipped', async () => {
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: buildEthereumDeployments(FEW_TOKENS),
      nativeCoins: [buildNativeCoin('ETH', 'ETH', null), ETH_USDC],
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await runQuotes();

    const [quotesRun] = await findQuotesRuns();
    expect(getSentTestCases(sends)).toHaveLength(FEW_TOKENS);
    expect(quotesRun?.test_case_count).toBe(FEW_TOKENS);
    warn.mockRestore();
  });

  test('rejects a second quotes Run at the same scheduled time on its kind and scheduled time, changing nothing and sending nothing', async () => {
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: buildEthereumDeployments(TEST_CASES_PER_MESSAGE * 2 + 1),
    });
    serveQueueBatchSends(QUOTES_TOKEN_TOPIC);
    await runQuotes();
    const firstRuns = await findQuotesRuns();
    const secondSends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await expect(
      runQuotes(QUOTES_SCHEDULED_AT, 'exec_quotes_2026_11_14_03_again'),
    ).rejects.toMatchObject({ constraint: 'run_kind_scheduled_at' });

    expect(await findQuotesRuns()).toEqual(firstRuns);
    expect(secondSends).toEqual([]);
  });
});
