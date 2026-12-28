import type { PGlite } from '@electric-sql/pglite';
import type { MessageMetadata } from '@vercel/queue';
import type { runQuotesToken as RunQuotesToken } from 'src/app/api/queues/quotes-token/_lib/helpers';
import type {
  QuotesTokenMessage,
  TestCase,
  TestCaseKey,
} from 'src/services/quotesRuns/mod';
import type { BestRoutesRequest } from 'src/test-utils/mod';

import { delay, HttpResponse } from 'msw';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import {
  HTTP_INTERNAL_SERVER_ERROR,
  HTTP_TOO_MANY_REQUESTS,
} from 'src/constants/mod';
import { getTestAmount } from 'src/services/quotesRuns/mod';
import {
  buildBestRoutesBody,
  getGunzippedJson,
  runOnFakeClock,
  serveBestRoutes,
  serveBlobPuts,
  serveQuotes,
  serveRateLimited,
  serveRoute,
  startTestDatabase,
  storeCoverageRun,
  stubBlobCredentials,
  TEST_DATABASE_URL,
  TEST_RANGO_API_BASE_URL,
} from 'src/test-utils/mod';

const QUOTES_RUN_ID = 'exec_quotes_2026_11_14_03';
const QUOTES_RUN_SCHEDULED_AT = '2026-11-14T03:00:00.000Z';
const COVERAGE_RUN_ID = 'exec_coverage_2026_11_14';
const COVERAGE_RUN_SCHEDULED_AT = '2026-11-14T02:00:00.000Z';
const QUOTES_TOKEN_TOPIC = 'quotes-token';
const RANGO_API_KEY = 'test-rango-api-key';
const DAY_MS = 86_400_000;
const ETH_PRICE = 3000;
const ETH_DECIMALS = 18;
const SLOW_ANSWER_MS = 30;
const IN_FLIGHT_ANSWER_MS = 10_000;
const CALL_GAP_MS = 1_000;
const USDC_DECIMALS = 6;
const PACED_TEST_CASE_COUNT = 3;
const ADDRESS_HEX_LENGTH = 40;
const IN_FLIGHT_TEST_CASE_COUNT = 5;
const CHUNK_TEST_CASE_COUNT = 3;
const ANSWERED_TEST_CASE_COUNT = 2;
const QUOTES_TOKEN_ENDPOINT = '/api/queues/quotes-token';
const ROUTE_COST_COLUMNS = {
  step_count: 1,
  protocol_fee_usd: 0.4,
  rango_fee_usd: 0.15,
};
const ROUTES_URL = `${TEST_RANGO_API_BASE_URL}/routing/bests?apiKey=${RANGO_API_KEY}`;

type NativeCoinFixture = {
  blockchain: string;
  symbol: string;
  decimals: number;
  rangoPrice: number;
};

type StablecoinFixture = {
  blockchain: string;
  address: string;
  symbol: string;
  decimals: number;
  rangoPrice: number | null;
};

type ListedTokenFixture = {
  blockchain: string;
  address: string;
  rangoSymbol: string;
};

type SwapColumns = {
  source_blockchain: string;
  source_address: string | null;
  destination_blockchain: string;
  destination_address: string;
};

type QuoteResultRow = SwapColumns & {
  quotes_run_id: string;
  outcome: string;
  fetched_at: Date;
  latency_ms: number;
};

const ETH_NATIVE_COIN: NativeCoinFixture = {
  blockchain: 'ETH',
  symbol: 'ETH',
  decimals: ETH_DECIMALS,
  rangoPrice: ETH_PRICE,
};

const ETH_USDC: StablecoinFixture = {
  blockchain: 'ETH',
  address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
  symbol: 'USDC',
  decimals: USDC_DECIMALS,
  rangoPrice: 1,
};

let pglite: PGlite;
let runQuotesToken: typeof RunQuotesToken;

beforeAll(() => {
  vi.stubEnv('DATABASE_URL', TEST_DATABASE_URL);
  vi.stubEnv('RANGO_API_KEY', RANGO_API_KEY);
  vi.stubEnv('RANGO_API_BASE_URL', TEST_RANGO_API_BASE_URL);
  vi.stubEnv('VERCEL_REGION', 'fra1');
  vi.stubEnv('VERCEL_DEPLOYMENT_ID', 'dpl_test');
});

afterAll(() => {
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  vi.resetModules();
  ({ runQuotesToken } =
    await import('src/app/api/queues/quotes-token/_lib/helpers'));
  pglite = await startTestDatabase();
  stubBlobCredentials();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function runQuotesTokenOnFakeClock(
  message: QuotesTokenMessage,
  metadata: MessageMetadata,
): Promise<void> {
  await runOnFakeClock(async () => runQuotesToken(message, metadata));
}

function buildStockToken(blockchain: string, index: number) {
  return {
    blockchain,
    address: `0x${index.toString().padStart(ADDRESS_HEX_LENGTH, '0')}`,
    rangoSymbol: `STK${index}x`,
  } satisfies ListedTokenFixture;
}

function buildStockTokens(count: number) {
  return Array.from({ length: count }, (_, index) =>
    buildStockToken('ETH', index + 1),
  );
}

function buildTestCase(
  nativeCoin: NativeCoinFixture,
  stockToken: ListedTokenFixture,
): TestCase {
  return {
    sourceBlockchain: nativeCoin.blockchain,
    sourceAddress: null,
    sourceSymbol: nativeCoin.symbol,
    destinationBlockchain: stockToken.blockchain,
    destinationAddress: stockToken.address,
    destinationSymbol: stockToken.rangoSymbol,
    amount: getTestAmount({ sourceType: 'native', ...nativeCoin }),
  };
}

function getTestCaseKey(testCase: TestCaseKey): TestCaseKey {
  return {
    sourceBlockchain: testCase.sourceBlockchain,
    sourceAddress: testCase.sourceAddress,
    destinationBlockchain: testCase.destinationBlockchain,
    destinationAddress: testCase.destinationAddress,
  };
}

function getSwapColumns(testCase: TestCaseKey): SwapColumns {
  return {
    source_blockchain: testCase.sourceBlockchain,
    source_address: testCase.sourceAddress,
    destination_blockchain: testCase.destinationBlockchain,
    destination_address: testCase.destinationAddress,
  };
}

function getTestCaseOfColumns(columns: SwapColumns): TestCaseKey {
  return {
    sourceBlockchain: columns.source_blockchain,
    sourceAddress: columns.source_address,
    destinationBlockchain: columns.destination_blockchain,
    destinationAddress: columns.destination_address,
  };
}

function buildStablecoinTestCase(
  stablecoin: StablecoinFixture,
  stockToken: ListedTokenFixture,
): TestCase {
  return {
    sourceBlockchain: stablecoin.blockchain,
    sourceAddress: stablecoin.address,
    sourceSymbol: stablecoin.symbol,
    destinationBlockchain: stockToken.blockchain,
    destinationAddress: stockToken.address,
    destinationSymbol: stockToken.rangoSymbol,
    amount: getTestAmount({ sourceType: 'stablecoin', ...stablecoin }),
  };
}

async function storeQuotesRun(): Promise<void> {
  await storeCoverageRun(pglite, {
    id: COVERAGE_RUN_ID,
    scheduledAt: COVERAGE_RUN_SCHEDULED_AT,
  });
  await pglite.query(
    `insert into run (id, kind, scheduled_at, executed_at)
     values ($1, 'quotes', $2, $2)`,
    [QUOTES_RUN_ID, QUOTES_RUN_SCHEDULED_AT],
  );
  await pglite.query(
    `insert into quotes_run (id, coverage_run_id, test_case_count)
     values ($1, $2, 1)`,
    [QUOTES_RUN_ID, COVERAGE_RUN_ID],
  );
}

function buildMessage(
  testCases: ReadonlyArray<TestCase>,
  chunkIndex = 0,
): QuotesTokenMessage {
  return {
    quotesRunId: QUOTES_RUN_ID,
    scheduledAt: QUOTES_RUN_SCHEDULED_AT,
    chunkIndex,
    testCases: [...testCases],
  };
}

function buildMessageMetadata(): MessageMetadata {
  return {
    messageId: `msg_${QUOTES_TOKEN_TOPIC}`,
    deliveryCount: 1,
    createdAt: new Date(QUOTES_RUN_SCHEDULED_AT),
    expiresAt: new Date(Date.parse(QUOTES_RUN_SCHEDULED_AT) + DAY_MS),
    topicName: QUOTES_TOKEN_TOPIC,
    consumerGroup: 'scout',
    region: 'fra1',
  };
}

async function findQuoteResults(): Promise<QuoteResultRow[]> {
  const { rows } = await pglite.query<QuoteResultRow>(
    'select * from quote_result order by destination_address',
  );

  return rows;
}

async function storeQuoteResult(testCase: TestCaseKey): Promise<void> {
  await pglite.query(
    `insert into quote_result
       (quotes_run_id, source_blockchain, source_address, destination_blockchain,
        destination_address, outcome, fetched_at, latency_ms)
     values ($1, $2, $3, $4, $5, 'route', $6, 0)`,
    [
      QUOTES_RUN_ID,
      testCase.sourceBlockchain,
      testCase.sourceAddress,
      testCase.destinationBlockchain,
      testCase.destinationAddress,
      QUOTES_RUN_SCHEDULED_AT,
    ],
  );
}

async function failQuoteResultInserts(): Promise<void> {
  await pglite.exec(`
    create function fail_quote_result_insert() returns trigger
      language plpgsql as $$
      begin
        raise exception 'quote_result is not writable';
      end
      $$;
    create trigger fail_quote_result_insert before insert on quote_result
      for each row execute function fail_quote_result_insert();
  `);
}

function buildErrorLogPathname(chunkIndex: number): string {
  return `errors/quotes-token/2026-11-14T03/${QUOTES_RUN_ID}/${chunkIndex}.json.gz`;
}

function serveHttpError(): Response {
  return HttpResponse.json(
    { message: 'Internal error' },
    { status: HTTP_INTERNAL_SERVER_ERROR },
  );
}

function serveBodyError(request: BestRoutesRequest): Response {
  return HttpResponse.json({
    ...buildBestRoutesBody(request, 'route-error', []),
    error: 'Something went wrong',
  });
}

describe('runQuotesToken', () => {
  test('records a Route for a Test Case Rango quotes', async () => {
    const stockToken = buildStockToken('ETH', 1);
    const testCase = buildTestCase(ETH_NATIVE_COIN, stockToken);
    await storeQuotesRun();
    const bestRoutesRequests = serveBestRoutes();

    await runQuotesToken(buildMessage([testCase]), buildMessageMetadata());

    expect(bestRoutesRequests).toHaveLength(1);
    expect(await findQuoteResults()).toEqual([
      expect.objectContaining({
        quotes_run_id: QUOTES_RUN_ID,
        ...getSwapColumns(testCase),
        outcome: 'route',
        ...ROUTE_COST_COLUMNS,
      }),
    ]);
  });

  test('writes the Stablecoin address as the source address of its row', async () => {
    const stockToken = buildStockToken('ETH', 1);
    const testCase = buildStablecoinTestCase(ETH_USDC, stockToken);
    await storeQuotesRun();
    serveBestRoutes();

    await runQuotesToken(buildMessage([testCase]), buildMessageMetadata());

    expect(await findQuoteResults()).toEqual([
      expect.objectContaining(getSwapColumns(testCase)),
    ]);
  });

  test('sends the Rango symbols and Test Amount the message carries, with no Source Token or Listed Token stored', async () => {
    const stockToken = buildStockToken('BSC', 1);
    const testCase: TestCase = {
      sourceBlockchain: 'BSC',
      sourceAddress: null,
      sourceSymbol: 'BNB',
      destinationBlockchain: 'BSC',
      destinationAddress: stockToken.address,
      destinationSymbol: stockToken.rangoSymbol,
      amount: '0.001111',
    };
    await storeQuotesRun();
    const bestRoutesRequests = serveBestRoutes();

    await runQuotesToken(buildMessage([testCase]), buildMessageMetadata());

    expect(
      bestRoutesRequests.map(({ from, to, amount }) => ({ from, to, amount })),
    ).toEqual([
      {
        from: { blockchain: 'BSC', symbol: 'BNB', address: null },
        to: {
          blockchain: 'BSC',
          symbol: stockToken.rangoSymbol,
          address: stockToken.address,
        },
        amount: '0.001111',
      },
    ]);
  });

  test('models a Stablecoin Test Amount as exactly 100', () => {
    expect(
      getTestAmount({ sourceType: 'stablecoin', rangoPrice: 1, decimals: 6 }),
    ).toBe('100');
  });

  test('sends 100 of a Stablecoin with no Rango Price, from its address and symbol', async () => {
    const unpricedUsdc: StablecoinFixture = { ...ETH_USDC, rangoPrice: null };
    const stockToken = buildStockToken('ETH', 1);
    const testCase = buildStablecoinTestCase(unpricedUsdc, stockToken);
    await storeQuotesRun();
    const bestRoutesRequests = serveBestRoutes();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await runQuotesToken(buildMessage([testCase]), buildMessageMetadata());

    expect(
      bestRoutesRequests.map(({ from, amount }) => ({ from, amount })),
    ).toEqual([
      {
        from: {
          blockchain: 'ETH',
          symbol: 'USDC',
          address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
        },
        amount: '100',
      },
    ]);
    expect(
      (await findQuoteResults()).map((row) => ({
        testCase: getTestCaseOfColumns(row),
        outcome: row.outcome,
      })),
    ).toEqual([{ testCase: getTestCaseKey(testCase), outcome: 'route' }]);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  test('sends the Source Token, destination and Test Amount with no other option', async () => {
    const stockToken = buildStockToken('ETH', 1);
    const testCase = buildTestCase(ETH_NATIVE_COIN, stockToken);
    await storeQuotesRun();
    const bestRoutesRequests = serveBestRoutes();

    await runQuotesToken(buildMessage([testCase]), buildMessageMetadata());

    expect(
      bestRoutesRequests.map(({ apiKey, body }) => ({ apiKey, body })),
    ).toEqual([
      {
        apiKey: RANGO_API_KEY,
        body: {
          from: { blockchain: 'ETH', symbol: 'ETH', address: null },
          to: {
            blockchain: 'ETH',
            symbol: stockToken.rangoSymbol,
            address: stockToken.address,
          },
          amount: '0.033333333',
        },
      },
    ]);
  });

  test.each([
    { quotes: ['route'], outcome: 'route' },
    { quotes: ['no_route', 'route'], outcome: 'route' },
    { quotes: ['no_route'], outcome: 'no_route' },
  ] as const)(
    'stores $outcome for quotes $quotes',
    async ({ quotes, outcome }) => {
      const stockToken = buildStockToken('ETH', 1);
      const testCase = buildTestCase(ETH_NATIVE_COIN, stockToken);
      await storeQuotesRun();
      serveBestRoutes(serveQuotes(quotes));

      await runQuotesToken(buildMessage([testCase]), buildMessageMetadata());

      expect(await findQuoteResults()).toEqual([
        expect.objectContaining({ outcome }),
      ]);
    },
  );

  test('stores an answer with no results as No Route, not a Quote Error', async () => {
    const stockToken = buildStockToken('ETH', 1);
    const testCase = buildTestCase(ETH_NATIVE_COIN, stockToken);
    await storeQuotesRun();
    serveBestRoutes(serveQuotes([]));

    await runQuotesToken(buildMessage([testCase]), buildMessageMetadata());

    expect(await findQuoteResults()).toEqual([
      expect.objectContaining({
        outcome: 'no_route',
      }),
    ]);
  });

  test.each([
    { errorKind: 'HTTP 500', resolveAnswer: serveHttpError },
    { errorKind: 'an error in the body', resolveAnswer: serveBodyError },
  ])(
    'stores $errorKind as a Quote Error on that Test Case only',
    async ({ resolveAnswer }) => {
      const failingStock = buildStockToken('ETH', 1);
      const quotedStock = buildStockToken('ETH', 2);
      const failingTestCase = buildTestCase(ETH_NATIVE_COIN, failingStock);
      const quotedTestCase = buildTestCase(ETH_NATIVE_COIN, quotedStock);
      await storeQuotesRun();
      serveBestRoutes(async (request) =>
        request.to.address === failingStock.address
          ? resolveAnswer(request)
          : serveRoute(request),
      );
      serveBlobPuts();

      await expect(
        runQuotesTokenOnFakeClock(
          buildMessage([failingTestCase, quotedTestCase]),
          buildMessageMetadata(),
        ),
      ).resolves.toBeUndefined();

      expect(await findQuoteResults()).toEqual([
        expect.objectContaining({
          ...getSwapColumns(failingTestCase),
          outcome: 'quote_error',
        }),
        expect.objectContaining({
          ...getSwapColumns(quotedTestCase),
          outcome: 'route',
        }),
      ]);
    },
  );

  test('records the latency from request to answer on the row, of a Quote Error too', async () => {
    const stockTokens = [1, 2].map((index) => buildStockToken('ETH', index));
    const testCases = stockTokens.map((stockToken) =>
      buildTestCase(ETH_NATIVE_COIN, stockToken),
    );
    await storeQuotesRun();
    serveBestRoutes(async (request) => {
      await delay(SLOW_ANSWER_MS);

      return request.to.address === stockTokens[0]?.address
        ? serveRoute(request)
        : serveHttpError();
    });
    serveBlobPuts();

    await runQuotesToken(buildMessage(testCases), buildMessageMetadata());

    const rows = await findQuoteResults();
    expect(rows.map(({ outcome }) => outcome)).toEqual([
      'route',
      'quote_error',
    ]);
    for (const { latency_ms } of rows) {
      expect(latency_ms).toBeGreaterThanOrEqual(SLOW_ANSWER_MS);
    }
  });

  test('keeps the API key out of every row, whatever the outcome', async () => {
    const stockTokens = buildStockTokens(CHUNK_TEST_CASE_COUNT);
    const testCases = stockTokens.map((stockToken) =>
      buildTestCase(ETH_NATIVE_COIN, stockToken),
    );
    await storeQuotesRun();
    serveBestRoutes(async (request) => {
      if (request.to.address === stockTokens[0]?.address) {
        return serveRoute(request);
      }
      if (request.to.address === stockTokens[1]?.address) {
        return serveQuotes(['no_route'])(request);
      }

      return serveHttpError();
    });
    serveBlobPuts();

    await runQuotesTokenOnFakeClock(
      buildMessage(testCases),
      buildMessageMetadata(),
    );

    const rows = await findQuoteResults();
    expect(rows.map(({ outcome }) => outcome)).toEqual([
      'route',
      'no_route',
      'quote_error',
    ]);
    expect(JSON.stringify(rows)).not.toContain(RANGO_API_KEY);
  });
});

describe('runQuotesToken error logs', () => {
  test('logs and stores only the Quote Errors of a message, in its own file', async () => {
    const stockTokens = buildStockTokens(CHUNK_TEST_CASE_COUNT);
    const testCases = stockTokens.map((stockToken) =>
      buildTestCase(ETH_NATIVE_COIN, stockToken),
    );
    await storeQuotesRun();
    serveBestRoutes(async (request) => {
      if (request.to.address === stockTokens[0]?.address) {
        return serveRoute(request);
      }
      if (request.to.address === stockTokens[1]?.address) {
        return serveQuotes([])(request);
      }

      return serveHttpError();
    });
    const blobPuts = serveBlobPuts();
    const chunkIndex = 4;

    await runQuotesTokenOnFakeClock(
      buildMessage(testCases, chunkIndex),
      buildMessageMetadata(),
    );

    const rows = await findQuoteResults();
    expect(blobPuts.map(({ pathname }) => pathname)).toEqual([
      buildErrorLogPathname(chunkIndex),
    ]);
    expect(blobPuts.map(getGunzippedJson)).toMatchObject([
      [
        {
          failed_at: rows[2]?.fetched_at.toISOString(),
          error: { name: 'SdkError', type: 'SERVER_ERROR' },
        },
      ],
    ]);
    expect(
      vi
        .mocked(console.error)
        .mock.calls.map(([label, details]) => [label, JSON.parse(details)]),
    ).toMatchObject([
      [
        'Quote Error',
        { testCase: testCases[2], error: { type: 'SERVER_ERROR' } },
      ],
    ]);
  });

  test('stores the Rango request of a Quote Error that has one', async () => {
    const testCase = buildTestCase(ETH_NATIVE_COIN, buildStockToken('ETH', 1));
    await storeQuotesRun();
    const bestRoutesRequests = serveBestRoutes(serveHttpError);
    const blobPuts = serveBlobPuts();

    await runQuotesToken(buildMessage([testCase]), buildMessageMetadata());

    expect(blobPuts.map(getGunzippedJson)).toMatchObject([
      [
        {
          endpoint: ROUTES_URL,
          request_payload: bestRoutesRequests[0]?.body,
        },
      ],
    ]);
  });

  test('stores the queue route and Test Case of a Quote Error without a failed request', async () => {
    const testCase = buildTestCase(ETH_NATIVE_COIN, buildStockToken('ETH', 1));
    await storeQuotesRun();
    serveBestRoutes(serveBodyError);
    const blobPuts = serveBlobPuts();

    await runQuotesToken(buildMessage([testCase]), buildMessageMetadata());

    expect(blobPuts.map(getGunzippedJson)).toMatchObject([
      [
        {
          endpoint: QUOTES_TOKEN_ENDPOINT,
          request_payload: testCase,
          error: { type: 'REQUEST_FAILED' },
        },
      ],
    ]);
  });

  test('writes no file and logs nothing for a message with no Quote Error', async () => {
    const stockTokens = buildStockTokens(ANSWERED_TEST_CASE_COUNT);
    const testCases = stockTokens.map((stockToken) =>
      buildTestCase(ETH_NATIVE_COIN, stockToken),
    );
    await storeQuotesRun();
    serveBestRoutes(async (request) =>
      request.to.address === stockTokens[0]?.address
        ? serveRoute(request)
        : serveQuotes([])(request),
    );
    const blobPuts = serveBlobPuts();

    await runQuotesTokenOnFakeClock(
      buildMessage(testCases),
      buildMessageMetadata(),
    );

    expect(blobPuts).toEqual([]);
    expect(console.error).not.toHaveBeenCalled();
  });

  test('writes two files in one folder for two messages of one quotes Run', async () => {
    await storeQuotesRun();
    serveBestRoutes(serveHttpError);
    const blobPuts = serveBlobPuts();

    for (const chunkIndex of [0, 1]) {
      const stockToken = buildStockToken('ETH', chunkIndex + 1);
      await runQuotesToken(
        buildMessage([buildTestCase(ETH_NATIVE_COIN, stockToken)], chunkIndex),
        buildMessageMetadata(),
      );
    }

    expect(blobPuts.map(({ pathname }) => pathname)).toEqual([
      buildErrorLogPathname(0),
      buildErrorLogPathname(1),
    ]);
  });
});

describe('runQuotesToken storage failures', () => {
  test('throws when the quote_result insert fails, with the Quote Errors already stored', async () => {
    const testCase = buildTestCase(ETH_NATIVE_COIN, buildStockToken('ETH', 1));
    await storeQuotesRun();
    serveBestRoutes(serveHttpError);
    const blobPuts = serveBlobPuts();
    await failQuoteResultInserts();

    await expect(
      runQuotesToken(buildMessage([testCase]), buildMessageMetadata()),
    ).rejects.toThrow();

    expect(blobPuts).toHaveLength(1);
    expect(await findQuoteResults()).toEqual([]);
  });
});

describe('runQuotesToken on an overlapping Delivery', () => {
  test('throws and stores nothing when another delivery stored one of its Test Cases meanwhile', async () => {
    const stockTokens = [1, 2].map((index) => buildStockToken('ETH', index));
    const testCases = stockTokens.map((stockToken) =>
      buildTestCase(ETH_NATIVE_COIN, stockToken),
    );
    const [overlappedTestCase] = testCases;
    if (overlappedTestCase === undefined) {
      throw new Error('The fixture needs a Test Case.');
    }
    await storeQuotesRun();
    let hasOverlapped = false;
    serveBestRoutes(async (request) => {
      if (!hasOverlapped) {
        hasOverlapped = true;
        await storeQuoteResult(overlappedTestCase);
      }

      return serveRoute(request);
    });

    await expect(
      runQuotesTokenOnFakeClock(
        buildMessage(testCases),
        buildMessageMetadata(),
      ),
    ).rejects.toThrow();

    expect((await findQuoteResults()).map(getTestCaseOfColumns)).toEqual([
      getTestCaseKey(overlappedTestCase),
    ]);
  });
});

describe('runQuotesToken rate limits', () => {
  test('a Test Case Rango answers HTTP 429 is called once and stored as a Quote Error', async () => {
    const stockToken = buildStockToken('ETH', 1);
    const testCase = buildTestCase(ETH_NATIVE_COIN, stockToken);
    await storeQuotesRun();
    const bestRoutesRequests = serveBestRoutes(serveRateLimited);
    const blobPuts = serveBlobPuts();

    await runQuotesTokenOnFakeClock(
      buildMessage([testCase]),
      buildMessageMetadata(),
    );

    expect(bestRoutesRequests).toHaveLength(1);
    expect(blobPuts.map(getGunzippedJson)).toMatchObject([
      [
        {
          error: {
            name: 'SdkError',
            type: 'TOO_MANY_REQUESTS',
            cause: { response: { status: HTTP_TOO_MANY_REQUESTS } },
          },
        },
      ],
    ]);
    expect(await findQuoteResults()).toEqual([
      expect.objectContaining({
        ...getSwapColumns(testCase),
        outcome: 'quote_error',
      }),
    ]);
  });

  test('starts the best-routes calls of one message at least a second apart', async () => {
    const stockTokens = buildStockTokens(PACED_TEST_CASE_COUNT);
    const testCases = stockTokens.map((stockToken) =>
      buildTestCase(ETH_NATIVE_COIN, stockToken),
    );
    await storeQuotesRun();
    const callStartsMs: number[] = [];
    serveBestRoutes(async (request) => {
      callStartsMs.push(Date.now());
      return serveRoute(request);
    });

    await runQuotesTokenOnFakeClock(
      buildMessage(testCases),
      buildMessageMetadata(),
    );

    const gapsMs = callStartsMs
      .slice(1)
      .map((callStartMs, index) => callStartMs - (callStartsMs[index] ?? 0));
    expect(gapsMs).toHaveLength(PACED_TEST_CASE_COUNT - 1);
    for (const gapMs of gapsMs) {
      expect(gapMs).toBeGreaterThanOrEqual(CALL_GAP_MS);
    }
  });

  test('starts every best-routes call of a message before the first answer comes back', async () => {
    const stockTokens = buildStockTokens(IN_FLIGHT_TEST_CASE_COUNT);
    const testCases = stockTokens.map((stockToken) =>
      buildTestCase(ETH_NATIVE_COIN, stockToken),
    );
    await storeQuotesRun();
    const callStartsMs: number[] = [];
    const answersMs: number[] = [];
    serveBestRoutes(async (request) => {
      callStartsMs.push(Date.now());
      await delay(IN_FLIGHT_ANSWER_MS);
      answersMs.push(Date.now());

      return serveRoute(request);
    });

    await runQuotesTokenOnFakeClock(
      buildMessage(testCases),
      buildMessageMetadata(),
    );

    expect(callStartsMs).toHaveLength(IN_FLIGHT_TEST_CASE_COUNT);
    expect(Math.max(...callStartsMs)).toBeLessThan(Math.min(...answersMs));
  });
});
