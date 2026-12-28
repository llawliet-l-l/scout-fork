import type * as Rango from 'src/services/rango/rango';
import type { QuoteOutcome, QuoteSwap } from 'src/services/rango/types';
import type { BestRoutesResolver } from 'src/test-utils/mod';

import { delay, http, HttpResponse } from 'msw';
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
  HTTP_INTERNAL_SERVER_ERROR,
  HTTP_TOO_MANY_REQUESTS,
} from 'src/constants/mod';
import {
  buildBestRoutesBody,
  serveBestRoutes,
  serveQuotes,
  server,
  serveRateLimited,
  serveRoute,
  TEST_RANGO_API_BASE_URL,
} from 'src/test-utils/mod';

const RANGO_API_KEY = 'test-rango-api-key';
const RANGO_METADATA_URL = `${TEST_RANGO_API_BASE_URL}/meta/compact`;

const SWAP: QuoteSwap = {
  from: { blockchain: 'ETH', symbol: 'ETH', address: null },
  to: {
    blockchain: 'ETH',
    symbol: 'STK1x',
    address: '0x0000000000000000000000000000000000000001',
  },
  amount: '0.033333333',
};

const QUOTE_OUTCOMES: ReadonlyArray<{
  quotes: Array<'route' | 'no_route'>;
  outcome: QuoteOutcome;
}> = [
  { quotes: ['route'], outcome: 'route' },
  { quotes: ['no_route', 'route'], outcome: 'route' },
  { quotes: ['no_route'], outcome: 'no_route' },
  { quotes: ['no_route', 'no_route'], outcome: 'no_route' },
];

const QUOTE_ERROR_ANSWERS: ReadonlyArray<{
  answerKind: string;
  resolveAnswer: Parameters<typeof serveBestRoutes>[0];
}> = [
  {
    answerKind: 'an HTTP 500',
    resolveAnswer: () =>
      HttpResponse.json(
        { message: 'Internal error' },
        { status: HTTP_INTERNAL_SERVER_ERROR },
      ),
  },
  {
    answerKind: 'an error in the body',
    resolveAnswer: (request) =>
      HttpResponse.json({
        ...buildBestRoutesBody(request, 'route-error', []),
        error: 'Something went wrong',
      }),
  },
];

const ROUTE_COST = { stepCount: 1, protocolFeeUsd: 0.4, rangoFeeUsd: 0.15 };

const SLOW_ANSWER_MS = 30;

const FETCH_TIME_ANSWERS: ReadonlyArray<{
  answerKind: string;
  resolveAnswer: BestRoutesResolver;
}> = [
  { answerKind: 'an answer', resolveAnswer: serveRoute },
  { answerKind: 'a rate-limited error', resolveAnswer: serveRateLimited },
];

let rango: typeof Rango;

beforeAll(() => {
  vi.stubEnv('RANGO_API_KEY', RANGO_API_KEY);
  vi.stubEnv('RANGO_API_BASE_URL', TEST_RANGO_API_BASE_URL);
});

afterAll(() => {
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  vi.resetModules();
  rango = await import('src/services/rango/rango');
});

describe('rate limited quote attempts', () => {
  test('judges an HTTP 429 as a Quote Error', async () => {
    serveBestRoutes(serveRateLimited);

    const attempt = await rango.tryFetchQuotes(SWAP);

    expect(attempt).toMatchObject({
      outcome: 'quote_error',
      error: {
        cause: { response: { status: HTTP_TOO_MANY_REQUESTS } },
      },
    });
  });
});

describe('quote outcomes', () => {
  test.each(QUOTE_OUTCOMES)(
    'judges an answer with quotes $quotes as $outcome',
    async ({ quotes, outcome }) => {
      serveBestRoutes(serveQuotes(quotes));

      const attempt = await rango.tryFetchQuotes(SWAP);

      expect(attempt).toMatchObject({ outcome });
    },
  );

  test('judges an answer with no results, which the SDK fails as NO_RESULT, as a No Route', async () => {
    serveBestRoutes(serveQuotes([]));

    const attempt = await rango.tryFetchQuotes(SWAP);

    expect(attempt).toMatchObject({ outcome: 'no_route' });
  });

  test.each(QUOTE_ERROR_ANSWERS)(
    'judges $answerKind as a Quote Error',
    async ({ resolveAnswer }) => {
      serveBestRoutes(resolveAnswer);

      const attempt = await rango.tryFetchQuotes(SWAP);

      expect(attempt).toMatchObject({ outcome: 'quote_error' });
    },
  );
});

describe('route costs', () => {
  test('counts the steps of a Route and sums its protocol and Rango fees in USD', async () => {
    serveBestRoutes(serveRoute);

    const attempt = await rango.tryFetchQuotes(SWAP);

    expect(attempt).toMatchObject({ cost: ROUTE_COST });
  });
});

describe('quote attempt fetch times', () => {
  test.each(FETCH_TIME_ANSWERS)(
    'records when $answerKind arrived, not when the call started',
    async ({ resolveAnswer }) => {
      let answeredAt = 0;
      serveBestRoutes(async (request) => {
        await delay(SLOW_ANSWER_MS);
        answeredAt = Date.now();

        return resolveAnswer(request);
      });

      const attempt = await rango.tryFetchQuotes(SWAP);

      expect(attempt.fetchedAt.getTime()).toBeGreaterThanOrEqual(answeredAt);
    },
  );
});

describe('the Rango metadata request', () => {
  test('fails without the API key on an HTTP error', async () => {
    server.use(
      http.get(RANGO_METADATA_URL, () =>
        HttpResponse.json({}, { status: HTTP_INTERNAL_SERVER_ERROR }),
      ),
    );

    const error: unknown = await rango
      .getLegacyRangoClient()
      .getAllMetadata()
      .catch((rejection: unknown) => rejection);

    expect(error).toBeInstanceOf(Error);
    expect(
      JSON.stringify(error, Object.getOwnPropertyNames(error)),
    ).not.toContain(RANGO_API_KEY);
  });

  test('fails without the API key when no answer arrives', async () => {
    server.use(http.get(RANGO_METADATA_URL, () => HttpResponse.error()));

    const error: unknown = await rango
      .getLegacyRangoClient()
      .getAllMetadata()
      .catch((rejection: unknown) => rejection);

    expect(error).toBeInstanceOf(Error);
    expect(
      JSON.stringify(error, Object.getOwnPropertyNames(error)),
    ).not.toContain(RANGO_API_KEY);
  });
});

describe('the legacy Rango client', () => {
  test('needs the API key only when called', async () => {
    vi.stubEnv('RANGO_API_KEY', undefined);
    vi.resetModules();
    const rangoWithoutKey = await import('src/services/rango/rango');

    expect(() => rangoWithoutKey.getLegacyRangoClient()).toThrow(
      'RANGO_API_KEY is not set',
    );
    vi.stubEnv('RANGO_API_KEY', RANGO_API_KEY);
  });
});
