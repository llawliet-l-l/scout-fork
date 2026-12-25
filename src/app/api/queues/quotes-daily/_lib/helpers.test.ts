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
import { splitIntoChunks } from 'src/helpers/mod';
import {
  buildBStocksStockList,
  serveBStocksStockList,
  serveFailingQueueBatchSends,
  serveQueueBatchSends,
  server,
  serveXStocksStockList,
  startTestDatabase,
  storeNativeCoins,
  storeCoverageRun as storeSeededCoverageRun,
  storeStockTokens,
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
const QUOTES_RUN_PERIOD_MS = 86_400_000;
const STALE_COVERAGE_AGE_MS = 172_800_000;
const MANY_TOKENS = 40;
const FEW_TOKENS = 3;
const LARGEST_COVERAGE_TOKEN_COUNT = 4_369;
const LARGEST_COVERAGE_MESSAGES = 73;
const SEEDED_ROWS_PER_INSERT = 1_000;
const SLOW_TEST_TIMEOUT_MS = 60_000;
const TEST_CASES_PER_MESSAGE = QUOTE_CONFIG.testCasesPerMessage;
const MESSAGES_PER_SEND = 100;
const LOCAL_WAVE_MESSAGE_COUNT = 6;
const EVM_ADDRESS_HEX_LENGTH = 40;
const HEX_RADIX = 16;
const ETH_PRICE = 3105.42;
const SOLANA_PRICE = 151.07;
const BSC_PRICE = 612.5;
const TRON_PRICE = 0.2875;
const BTC_PRICE = 97_250.5;
const ARBITRUM_PRICE = 3104.9;
const STOCK_PRICE = 229.35;
const CHECKSUM_STOCK_ADDRESS = '0x9D275685dC284c8eB1C79f6ABA7a63Dc75ec890a';
const ETH_USDC_ADDRESS = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
const ETH_USDT_ADDRESS = '0xdAC17F958D2ee523a2206206994597C13D831ec7';
const BSC_USDT_ADDRESS = '0x55d398326f99059fF775485246999027B3197955';
const BSC_USDC_ADDRESS = '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d';
const SOLANA_USDC_ADDRESS = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const SOLANA_USDT_ADDRESS = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';
const TRON_USDC_ADDRESS = 'TEkxiTehnzSmSe2XqrBj4w32RUN966rdz8';
const TRON_USDT_ADDRESS = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';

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
const ETH_USDT = buildStablecoin('ETH', 'USDT', ETH_USDT_ADDRESS, 1);
const BSC_USDT = buildStablecoin('BSC', 'USDT', BSC_USDT_ADDRESS, 1);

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

function getSortedTestCases<Entry extends PlannedTestCase>(
  testCases: ReadonlyArray<Entry>,
): Entry[] {
  return testCases.toSorted(
    (first, second) =>
      first.destinationBlockchain.localeCompare(second.destinationBlockchain) ||
      first.destinationAddress.localeCompare(second.destinationAddress) ||
      first.sourceBlockchain.localeCompare(second.sourceBlockchain) ||
      (first.sourceAddress ?? '').localeCompare(second.sourceAddress ?? ''),
  );
}

function getSameChainTestCases<Entry extends PlannedTestCase>(
  testCases: ReadonlyArray<Entry>,
): Entry[] {
  return testCases.filter(
    ({ sourceBlockchain, destinationBlockchain }) =>
      sourceBlockchain === destinationBlockchain,
  );
}

function getUniqueSentDestinations(sends: QueueMessage[][]): string[] {
  return [...new Set(getSentDestinations(sends))];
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

describe('quotes run Test Cases', () => {
  test('plans every Listed Stock Token of the coverage in each of two runs a day apart', async () => {
    const deployments = [
      ...buildEthereumDeployments(MANY_TOKENS),
      ...Array.from({ length: MANY_TOKENS }, (_value, index) =>
        buildDeployment('BinanceSmartChain', buildEvmAddress(index, '6')),
      ),
    ];
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments,
    });
    const expectedDestinations = deployments
      .map(({ network, address }) =>
        network === 'Ethereum' ? `ETH:${address}` : `BSC:${address}`,
      )
      .toSorted();
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    for (let run = 0; run < 2; run += 1) {
      sends.length = 0;
      await runQuotes(
        getScheduledAtAfter(QUOTES_SCHEDULED_AT, run * QUOTES_RUN_PERIOD_MS),
        `exec_quotes_run_${run}`,
      );

      expect(getUniqueSentDestinations(sends).toSorted()).toEqual(
        expectedDestinations,
      );
    }
  });

  test("gives each Listed Stock Token on every chain one Same-chain Test Case from its Native Coin and one Cross-chain Test Case from each other Top Blockchain's Native Coin, in ceil(n / testCasesPerMessage) messages", async () => {
    const deployments = [
      ...buildEthereumDeployments(TEST_CASES_PER_MESSAGE + MANY_TOKENS),
      ...Array.from({ length: MANY_TOKENS }, (_value, index) =>
        buildDeployment('BinanceSmartChain', buildEvmAddress(index, '6')),
      ),
      ...Array.from({ length: MANY_TOKENS }, (_value, index) =>
        buildDeployment('Solana', `So1anaStockMint${index}`),
      ),
    ];
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments,
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await runQuotes();

    const expectedTestCases = deployments.flatMap(({ network, address }) =>
      ['ETH', 'BSC', 'SOLANA'].map((sourceBlockchain) => ({
        sourceBlockchain,
        sourceAddress: null,
        destinationBlockchain: RANGO_CHAIN_BY_NETWORK[network] ?? '',
        destinationAddress: address,
      })),
    );
    expect(getSortedTestCases(getSentTestCases(sends))).toEqual(
      getSortedTestCases(expectedTestCases),
    );
    expect(getSentMessages(sends)).toHaveLength(
      Math.ceil(expectedTestCases.length / TEST_CASES_PER_MESSAGE),
    );
  });

  test("plans Cross-chain Test Cases from every Source Token of each Top Blockchain other than the token's own, and keeps its Same-chain ones", async () => {
    const ethDeployments = buildEthereumDeployments(FEW_TOKENS);
    const arbitrumDeployments = Array.from(
      { length: FEW_TOKENS },
      (_value, index) =>
        buildDeployment('Arbitrum', buildEvmAddress(index, 'b')),
    );
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: [...ethDeployments, ...arbitrumDeployments],
      nativeCoins: [
        ...PRICED_NATIVE_COINS,
        ETH_USDC,
        ETH_USDT,
        BSC_USDT,
        buildStablecoin('BSC', 'USDC', BSC_USDC_ADDRESS, 1),
        buildStablecoin('SOLANA', 'USDC', SOLANA_USDC_ADDRESS, 1),
        buildStablecoin('SOLANA', 'USDT', SOLANA_USDT_ADDRESS, 1),
        buildNativeCoin('TRON', 'TRX', TRON_PRICE),
        buildStablecoin('TRON', 'USDC', TRON_USDC_ADDRESS, 1),
        buildStablecoin('TRON', 'USDT', TRON_USDT_ADDRESS, 1),
        buildNativeCoin('BTC', 'BTC', BTC_PRICE),
        buildNativeCoin('ARBITRUM', 'ETH', ARBITRUM_PRICE),
      ],
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await runQuotes();

    const sourceAddressesByChain: Readonly<
      Record<string, ReadonlyArray<string | null>>
    > = {
      ETH: [null, ETH_USDC_ADDRESS, ETH_USDT_ADDRESS],
      TRON: [null, TRON_USDC_ADDRESS, TRON_USDT_ADDRESS],
      BTC: [null],
      SOLANA: [null, SOLANA_USDC_ADDRESS, SOLANA_USDT_ADDRESS],
      BSC: [null, BSC_USDC_ADDRESS, BSC_USDT_ADDRESS],
      ARBITRUM: [null],
    };
    const buildExpectedTestCases = (
      destinationBlockchain: string,
      deployments: ReadonlyArray<StockDeployment>,
      sourceBlockchains: ReadonlyArray<string>,
    ): PlannedTestCase[] =>
      deployments.flatMap(({ address }) =>
        sourceBlockchains.flatMap((sourceBlockchain) =>
          (sourceAddressesByChain[sourceBlockchain] ?? []).map(
            (sourceAddress) => ({
              sourceBlockchain,
              sourceAddress,
              destinationBlockchain,
              destinationAddress: address,
            }),
          ),
        ),
      );
    expect(QUOTE_CONFIG.topBlockchains).toEqual([
      'ETH',
      'TRON',
      'BTC',
      'SOLANA',
      'BSC',
    ]);
    expect(getSortedTestCases(getSentTestCases(sends))).toEqual(
      getSortedTestCases([
        ...buildExpectedTestCases('ETH', ethDeployments, [
          'ETH',
          'TRON',
          'BTC',
          'SOLANA',
          'BSC',
        ]),
        ...buildExpectedTestCases('ARBITRUM', arbitrumDeployments, [
          'ARBITRUM',
          'ETH',
          'TRON',
          'BTC',
          'SOLANA',
          'BSC',
        ]),
      ]),
    );
  });

  test("sizes a Cross-chain Test Case from a Top Blockchain's Native Coin by that coin's Rango Price", async () => {
    const [deployment] = buildEthereumDeployments(1);
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: deployment === undefined ? [] : [deployment],
      nativeCoins: [buildNativeCoin('BTC', 'BTC', BTC_PRICE)],
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await runQuotes();

    expect(getSentEntries(sends)).toEqual([
      {
        sourceBlockchain: 'BTC',
        sourceAddress: null,
        sourceSymbol: 'BTC',
        destinationBlockchain: 'ETH',
        destinationAddress: deployment?.address,
        destinationSymbol: 'STOCKx',
        amount: '0.0010282723',
      },
    ]);
  });

  test("gives each Listed Stock Token one Same-chain Test Case from each of its chain's Stablecoins, at the address in Rango's casing", async () => {
    const deployments = buildEthereumDeployments(FEW_TOKENS);
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments,
      nativeCoins: [...PRICED_NATIVE_COINS, ETH_USDC, ETH_USDT],
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await runQuotes();

    const expectedTestCases = deployments.flatMap(({ address }) =>
      [ETH_USDC_ADDRESS, ETH_USDT_ADDRESS, null].map((sourceAddress) => ({
        sourceBlockchain: 'ETH',
        sourceAddress,
        destinationBlockchain: 'ETH',
        destinationAddress: address,
      })),
    );
    expect(
      getSortedTestCases(getSameChainTestCases(getSentTestCases(sends))),
    ).toEqual(getSortedTestCases(expectedTestCases));
  });

  test("sends each Test Case with its Source Token's and Listed Token's Rango symbols and its Test Amount", async () => {
    const [deployment] = buildEthereumDeployments(1);
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: deployment === undefined ? [] : [deployment],
      nativeCoins: [...PRICED_NATIVE_COINS, ETH_USDC],
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await runQuotes();

    expect(
      getSortedTestCases(getSameChainTestCases(getSentEntries(sends))),
    ).toEqual([
      {
        sourceBlockchain: 'ETH',
        sourceAddress: null,
        sourceSymbol: 'ETH',
        destinationBlockchain: 'ETH',
        destinationAddress: deployment?.address,
        destinationSymbol: 'STOCKx',
        amount: '0.032201763',
      },
      {
        sourceBlockchain: 'ETH',
        sourceAddress: ETH_USDC_ADDRESS,
        sourceSymbol: 'USDC',
        destinationBlockchain: 'ETH',
        destinationAddress: deployment?.address,
        destinationSymbol: 'STOCKx',
        amount: '100',
      },
    ]);
  });

  test('plans a Stablecoin Test Case even when the Stablecoin has no Rango Price', async () => {
    const [deployment] = buildEthereumDeployments(1);
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: deployment === undefined ? [] : [deployment],
      nativeCoins: [
        ...PRICED_NATIVE_COINS,
        buildStablecoin('ETH', 'USDC', ETH_USDC_ADDRESS, null),
      ],
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await runQuotes();

    expect(
      getSortedTestCases(getSameChainTestCases(getSentTestCases(sends))),
    ).toEqual(
      [null, ETH_USDC_ADDRESS].map((sourceAddress) => ({
        sourceBlockchain: 'ETH',
        sourceAddress,
        destinationBlockchain: 'ETH',
        destinationAddress: deployment?.address,
      })),
    );
  });

  test('plans only the Native Coin Test Case for a Listed Stock Token on a chain with no Stablecoins', async () => {
    const bscDeployments = Array.from({ length: FEW_TOKENS }, (_value, index) =>
      buildDeployment('BinanceSmartChain', buildEvmAddress(index, '6')),
    );
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: [...buildEthereumDeployments(FEW_TOKENS), ...bscDeployments],
      nativeCoins: [...PRICED_NATIVE_COINS, ETH_USDC],
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await runQuotes();

    expect(
      getSortedTestCases(
        getSameChainTestCases(getSentTestCases(sends)).filter(
          ({ destinationBlockchain }) => destinationBlockchain === 'BSC',
        ),
      ),
    ).toEqual(
      bscDeployments
        .map(({ address }) => address)
        .toSorted()
        .map((address) => ({
          sourceBlockchain: 'BSC',
          sourceAddress: null,
          destinationBlockchain: 'BSC',
          destinationAddress: address,
        })),
    );
  });

  test('still plans the Stablecoin Test Cases of a chain whose Native Coin has no Rango Price, and logs the skipped Native Coin Test Cases under its chain', async () => {
    const deployments = buildEthereumDeployments(FEW_TOKENS);
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments,
      nativeCoins: [buildNativeCoin('ETH', 'ETH', null), ETH_USDC],
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await runQuotes();

    const sortedAddresses = deployments
      .map(({ address }) => address)
      .toSorted();
    expect(getSortedTestCases(getSentTestCases(sends))).toEqual(
      sortedAddresses.map((address) => ({
        sourceBlockchain: 'ETH',
        sourceAddress: ETH_USDC_ADDRESS,
        destinationBlockchain: 'ETH',
        destinationAddress: address,
      })),
    );
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      'Skipped Test Cases from Native Coins with no Rango Price',
      {
        quotesRunId: QUOTES_EXECUTION_ID,
        coverageRunId: COVERAGE_EXECUTION_ID,
        nativeCoins: [{ blockchain: 'ETH', skippedCount: deployments.length }],
      },
    );
    warn.mockRestore();
  });

  test('plans no Test Case for unlisted Stock Tokens or Stock Tokens on a disabled or unsupported chain', async () => {
    const listed = buildEthereumDeployments(2);
    const unlistedOrNotOnEnabledChain = [
      ...buildEthereumDeployments(MANY_TOKENS, '8').map(({ address }) =>
        buildDeployment('Ethereum', address, false),
      ),
      ...Array.from({ length: MANY_TOKENS }, (_value, index) =>
        buildDeployment('Mantle', buildEvmAddress(index, '9')),
      ),
      ...Array.from({ length: MANY_TOKENS }, (_value, index) =>
        buildDeployment('Monad', buildEvmAddress(index, 'a')),
      ),
    ];
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: [...listed, ...unlistedOrNotOnEnabledChain],
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await runQuotes();

    expect(getUniqueSentDestinations(sends).toSorted()).toEqual(
      listed.map(({ address }) => `ETH:${address}`).toSorted(),
    );
  });

  test('skips the Same-chain and Cross-chain Test Cases of a Native Coin with no Rango Price, logs them together under its chain, and plans the rest as normal', async () => {
    const ethDeployments = buildEthereumDeployments(FEW_TOKENS);
    const solanaDeployments = Array.from(
      { length: MANY_TOKENS },
      (_value, index) => buildDeployment('Solana', `So1anaStockMint${index}`),
    );
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: [...ethDeployments, ...solanaDeployments],
      nativeCoins: [
        buildNativeCoin('ETH', 'ETH', null),
        buildNativeCoin('SOLANA', 'SOL', SOLANA_PRICE),
      ],
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await runQuotes();

    expect(getSortedTestCases(getSentTestCases(sends))).toEqual(
      getSortedTestCases(
        [
          ...ethDeployments.map(({ address }) => ['ETH', address]),
          ...solanaDeployments.map(({ address }) => ['SOLANA', address]),
        ].map(([destinationBlockchain = '', destinationAddress = '']) => ({
          sourceBlockchain: 'SOLANA',
          sourceAddress: null,
          destinationBlockchain,
          destinationAddress,
        })),
      ),
    );
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      'Skipped Test Cases from Native Coins with no Rango Price',
      {
        quotesRunId: QUOTES_EXECUTION_ID,
        coverageRunId: COVERAGE_EXECUTION_ID,
        nativeCoins: [
          {
            blockchain: 'ETH',
            skippedCount: ethDeployments.length + solanaDeployments.length,
          },
        ],
      },
    );
    warn.mockRestore();
  });

  test('plans no Test Case from a chain the coverage Run has no Source Tokens for, logs no skipped Test Case, and plans from other chains as normal', async () => {
    const ethDeployments = buildEthereumDeployments(FEW_TOKENS);
    const solanaDeployments = Array.from(
      { length: MANY_TOKENS },
      (_value, index) => buildDeployment('Solana', `So1anaStockMint${index}`),
    );
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: [...ethDeployments, ...solanaDeployments],
      nativeCoins: [buildNativeCoin('SOLANA', 'SOL', SOLANA_PRICE)],
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await runQuotes();

    const testCases = getSentTestCases(sends);
    expect(testCases).toHaveLength(ethDeployments.length + MANY_TOKENS);
    for (const { sourceBlockchain } of testCases) {
      expect(sourceBlockchain).toBe('SOLANA');
    }
    expect(warn).not.toHaveBeenCalledWith(
      'Skipped Test Cases from Native Coins with no Rango Price',
      expect.anything(),
    );
    warn.mockRestore();
  });

  test('records the quotes Run, plans nothing and logs no skipped Test Case when no source token is current', async () => {
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: buildEthereumDeployments(FEW_TOKENS),
    });
    await pglite.query('delete from source_token');
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await runQuotes();

    expect(await findQuotesRuns()).toEqual([
      expect.objectContaining({ id: QUOTES_EXECUTION_ID }),
    ]);
    expect(warn).not.toHaveBeenCalledWith(
      'Skipped Test Cases from Native Coins with no Rango Price',
      expect.anything(),
    );
    expect(getSentDestinations(sends)).toEqual([]);
    warn.mockRestore();
  });

  test('logs one entry per Native Coin with no Rango Price, with its chain and the number of Test Cases it skipped', async () => {
    const skippedDeployments = buildEthereumDeployments(FEW_TOKENS);
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: skippedDeployments,
      nativeCoins: [
        buildNativeCoin('ETH', 'ETH', null),
        buildNativeCoin('SOLANA', 'SOL', null),
      ],
    });
    serveQueueBatchSends(QUOTES_TOKEN_TOPIC);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await runQuotes();

    const unpricedNativeCoins = [
      { blockchain: 'ETH', skippedCount: skippedDeployments.length },
      { blockchain: 'SOLANA', skippedCount: skippedDeployments.length },
    ];
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      'Skipped Test Cases from Native Coins with no Rango Price',
      {
        quotesRunId: QUOTES_EXECUTION_ID,
        coverageRunId: COVERAGE_EXECUTION_ID,
        nativeCoins: expect.arrayContaining(unpricedNativeCoins),
      },
    );
    expect(warn.mock.calls[0]?.[1].nativeCoins).toHaveLength(
      unpricedNativeCoins.length,
    );
    warn.mockRestore();
  });

  test("sends a Test Case to its Listed Token's address in Rango's casing, not the Stock Issuer's", async () => {
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: [
        {
          ...buildDeployment('Ethereum', CHECKSUM_STOCK_ADDRESS.toLowerCase()),
          rangoAddress: CHECKSUM_STOCK_ADDRESS,
        },
      ],
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await runQuotes();

    expect(getUniqueSentDestinations(sends)).toEqual([
      `ETH:${CHECKSUM_STOCK_ADDRESS}`,
    ]);
    const { rows } = await pglite.query(
      'select address, listed_token_address from stock_coverage',
    );
    expect(rows).toEqual([
      {
        address: CHECKSUM_STOCK_ADDRESS.toLowerCase(),
        listed_token_address: CHECKSUM_STOCK_ADDRESS,
      },
    ]);
  });
});

describe('quotes run messages', () => {
  test('sends every Test Case in exactly one message of at most testCasesPerMessage Test Cases to quotes-token', async () => {
    const plannedCount = TEST_CASES_PER_MESSAGE * 2 + 1;
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: buildEthereumDeployments(plannedCount),
      nativeCoins: [ETH_NATIVE_COIN],
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await runQuotes();

    const messages = getSentMessages(sends);
    expect(
      messages.map(
        ({ payload }) => (payload as { testCases: unknown[] }).testCases.length,
      ),
    ).toEqual([TEST_CASES_PER_MESSAGE, TEST_CASES_PER_MESSAGE, 1]);
    expect(messages.map(({ payload }) => payload)).toEqual(
      [0, 1, 2].map((chunkIndex) =>
        expect.objectContaining({
          quotesRunId: QUOTES_EXECUTION_ID,
          scheduledAt: QUOTES_SCHEDULED_AT,
          chunkIndex,
        }),
      ),
    );
    for (const message of messages) {
      expect(message.payload).not.toHaveProperty('coverageRunId');
    }
    expect(new Set(getSentDestinations(sends)).size).toBe(plannedCount);
  });

  test(
    'sends a run of more than 100 messages in several calls of at most 100 messages',
    async () => {
      const messageCount = MESSAGES_PER_SEND + 1;
      const coverageRun = await storeSeededCoverageRun(pglite, {
        id: COVERAGE_EXECUTION_ID,
        scheduledAt: COVERAGE_SCHEDULED_AT,
      });
      const stockTokens = buildEthereumDeployments(
        TEST_CASES_PER_MESSAGE * messageCount,
      ).map((deployment, index) => ({
        stockIssuer: 'xstocks' as const,
        assetId: `asset-${index}`,
        issuerNetwork: 'Ethereum',
        blockchain: 'ETH',
        address: deployment.address,
        isListed: true,
        chainStatus: 'enabled' as const,
        rangoPrice: STOCK_PRICE,
        listedTokenAddress: deployment.address,
        rangoSymbol: 'STOCKx',
      }));
      for (const seededRows of splitIntoChunks(
        stockTokens,
        SEEDED_ROWS_PER_INSERT,
      )) {
        await storeStockTokens(pglite, coverageRun, seededRows);
      }
      await storeNativeCoins(pglite, coverageRun, [
        {
          blockchain: 'ETH',
          symbol: 'ETH',
          decimals: 18,
          rangoPrice: ETH_PRICE,
        },
      ]);
      const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

      await runQuotes();

      expect(sends.map((send) => send.length)).toEqual([MESSAGES_PER_SEND, 1]);
    },
    SLOW_TEST_TIMEOUT_MS,
  );

  test(
    'plans every Listed Stock Token of the largest coverage run in full messages',
    async () => {
      await storeCoverageRun({
        executionId: COVERAGE_EXECUTION_ID,
        scheduledAt: COVERAGE_SCHEDULED_AT,
        deployments: buildEthereumDeployments(LARGEST_COVERAGE_TOKEN_COUNT),
        nativeCoins: [ETH_NATIVE_COIN],
      });
      const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

      await runQuotes();

      expect(getSentTestCases(sends)).toHaveLength(
        LARGEST_COVERAGE_TOKEN_COUNT,
      );
      expect(getSentMessages(sends)).toHaveLength(LARGEST_COVERAGE_MESSAGES);
    },
    SLOW_TEST_TIMEOUT_MS,
  );

  test('throws when the queue fails to accept a message', async () => {
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: buildEthereumDeployments(1),
    });
    serveFailingQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await expect(runQuotes()).rejects.toThrow();
  });

  test('sends every message to the cloud queue at once, keeping no count of outstanding messages', async () => {
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: buildEthereumDeployments(
        TEST_CASES_PER_MESSAGE * (LOCAL_WAVE_MESSAGE_COUNT - 1) + 1,
      ),
      nativeCoins: [ETH_NATIVE_COIN],
    });
    const sends = serveQueueBatchSends(QUOTES_TOKEN_TOPIC);

    await runQuotes();

    expect(sends.map((send) => send.length)).toEqual([
      LOCAL_WAVE_MESSAGE_COUNT,
    ]);
  });

  test('makes no Rango quote call while planning', async () => {
    await storeCoverageRun({
      executionId: COVERAGE_EXECUTION_ID,
      scheduledAt: COVERAGE_SCHEDULED_AT,
      deployments: buildEthereumDeployments(FEW_TOKENS),
    });
    serveQueueBatchSends(QUOTES_TOKEN_TOPIC);
    const rangoRequests: string[] = [];
    server.use(
      http.all(`${RANGO_API_BASE_URL}/*`, ({ request }) => {
        rangoRequests.push(request.url);
        return HttpResponse.json({});
      }),
    );

    await runQuotes();

    expect(rangoRequests).toEqual([]);
  });
});
