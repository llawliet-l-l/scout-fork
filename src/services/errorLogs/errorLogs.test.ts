import type { MessageMetadata } from '@vercel/queue';

import { SdkError } from '@rango-dev/sdk';
import axios from 'axios';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { HTTP_TOO_MANY_REQUESTS } from 'src/constants/mod';
import {
  buildErrorLogEntry,
  buildErrorLoggedHandler,
  storeErrorLogs,
} from 'src/services/errorLogs/mod';
import {
  getGunzippedJson,
  serveBlobPuts,
  server,
  stubBlobCredentials,
  TEST_OIDC_TOKEN,
  TEST_RANGO_API_BASE_URL,
  TEST_STORE_ID,
} from 'src/test-utils/mod';

const SCHEDULED_AT = '2026-11-14T02:00:00.000Z';
const FAILED_AT = '2026-11-14T02:03:00.000Z';
const MESSAGE = { executionId: 'exec_1', scheduledAt: SCHEDULED_AT };
const MESSAGE_PATHNAME = 'errors/coverage-daily/2026-11-14T02/exec_1.json.gz';
const ROUTES_URL = `${TEST_RANGO_API_BASE_URL}/routing/bests?apiKey=test-key`;
const METADATA_URL = `${TEST_RANGO_API_BASE_URL}/meta/compact`;
const REQUEST_BODY = { from: { symbol: 'USDC' }, amount: '100' };
const FALLBACK = {
  endpoint: '/api/queues/quotes-token',
  requestPayload: { symbol: 'TSLA', amount: '100' },
};

beforeEach(() => {
  stubBlobCredentials();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

function buildMessageMetadata(): MessageMetadata {
  return {
    messageId: 'msg_1',
    deliveryCount: 1,
    createdAt: new Date(SCHEDULED_AT),
    expiresAt: new Date('2026-11-15T02:00:00.000Z'),
    topicName: 'coverage-daily',
    consumerGroup: 'coverage-daily',
    region: 'fra1',
  };
}

async function runFailingHandler(thrown: unknown): Promise<unknown> {
  const handler = buildErrorLoggedHandler(
    {
      topic: 'coverage-daily',
      getLogName: (message: typeof MESSAGE) => message.executionId,
    },
    async () => {
      throw thrown;
    },
  );

  return handler(MESSAGE, buildMessageMetadata()).catch(
    (rejection: unknown) => rejection,
  );
}

async function fetchAxiosError(
  request: () => Promise<unknown>,
): Promise<unknown> {
  server.use(
    http.all(`${TEST_RANGO_API_BASE_URL}/*`, () =>
      HttpResponse.json(
        { error: 'Too many requests' },
        { status: HTTP_TOO_MANY_REQUESTS },
      ),
    ),
  );

  return request().catch((rejection: unknown) => rejection);
}

describe('an error-logged queue handler', () => {
  test('stores the queue route, message, time and error in one private gzipped file, then rethrows the same error', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(FAILED_AT);
    const puts = serveBlobPuts();
    const thrown = new Error('metadata has no tokens');

    const rejection = await runFailingHandler(thrown);

    expect(rejection).toBe(thrown);
    expect(
      puts.map(({ pathname, access, authorization, storeId }) => ({
        pathname,
        access,
        authorization,
        storeId,
      })),
    ).toEqual([
      {
        pathname: MESSAGE_PATHNAME,
        access: 'private',
        authorization: `Bearer ${TEST_OIDC_TOKEN}`,
        storeId: TEST_STORE_ID,
      },
    ]);
    expect(puts.map(getGunzippedJson)).toStrictEqual([
      [
        {
          endpoint: '/api/queues/coverage-daily',
          request_payload: MESSAGE,
          failed_at: FAILED_AT,
          error: {
            name: 'Error',
            message: 'metadata has no tokens',
            code: null,
            status: null,
            type: null,
          },
        },
      ],
    ]);
  });

  test('stores the URL and parsed body of the Axios request that failed', async () => {
    const puts = serveBlobPuts();
    const thrown = await fetchAxiosError(async () =>
      axios.post(ROUTES_URL, REQUEST_BODY),
    );

    await runFailingHandler(thrown);

    expect(puts.map(getGunzippedJson)).toMatchObject([
      [{ endpoint: ROUTES_URL, request_payload: REQUEST_BODY }],
    ]);
  });

  test('stores the Axios request of an error that has it as its cause, with the base URL', async () => {
    const puts = serveBlobPuts();
    const cause = await fetchAxiosError(async () =>
      axios
        .create({ baseURL: TEST_RANGO_API_BASE_URL })
        .post('/routing/bests?apiKey=test-key', REQUEST_BODY),
    );

    await runFailingHandler(
      new SdkError('TOO_MANY_REQUESTS', 'rate limited', { cause }),
    );

    expect(puts.map(getGunzippedJson)).toMatchObject([
      [
        {
          endpoint: ROUTES_URL,
          request_payload: REQUEST_BODY,
          error: { type: 'TOO_MANY_REQUESTS' },
        },
      ],
    ]);
  });

  test('stores the query params of an Axios request without a body', async () => {
    const puts = serveBlobPuts();
    const thrown = await fetchAxiosError(async () =>
      axios.get(METADATA_URL, { params: { page: 2 } }),
    );

    await runFailingHandler(thrown);

    expect(puts.map(getGunzippedJson)).toMatchObject([
      [{ endpoint: METADATA_URL, request_payload: { page: 2 } }],
    ]);
  });

  test('keeps a request body that is not JSON as the sent string', async () => {
    const puts = serveBlobPuts();
    const thrown = await fetchAxiosError(async () =>
      axios.post(METADATA_URL, 'page=2'),
    );

    await runFailingHandler(thrown);

    expect(puts.map(getGunzippedJson)).toMatchObject([
      [{ request_payload: 'page=2' }],
    ]);
  });

  test('writes two files in one folder for two messages of one quotes Run', async () => {
    const puts = serveBlobPuts();
    const handler = buildErrorLoggedHandler(
      {
        topic: 'quotes-token',
        getLogName: (message: {
          quotesRunId: string;
          chunkIndex: number;
          scheduledAt: string;
        }) => `${message.quotesRunId}/${message.chunkIndex}`,
      },
      async () => {
        throw new Error('database is down');
      },
    );

    for (const chunkIndex of [0, 1]) {
      await expect(
        handler(
          { quotesRunId: 'run_1', chunkIndex, scheduledAt: SCHEDULED_AT },
          buildMessageMetadata(),
        ),
      ).rejects.toThrow('database is down');
    }

    expect(puts.map(({ pathname }) => pathname)).toEqual([
      'errors/quotes-token/2026-11-14T02/run_1/0.json.gz',
      'errors/quotes-token/2026-11-14T02/run_1/1.json.gz',
    ]);
  });

  test('stores nothing when the handler succeeds', async () => {
    const puts = serveBlobPuts();
    const handler = buildErrorLoggedHandler(
      {
        topic: 'coverage-daily',
        getLogName: (message: typeof MESSAGE) => message.executionId,
      },
      async () => {},
    );

    await handler(MESSAGE, buildMessageMetadata());

    expect(puts).toEqual([]);
  });
});

describe('an error log entry', () => {
  test('takes the given fallback when the error has no Axios request', () => {
    const error = new Error('no result');

    const entry = buildErrorLogEntry(error, FALLBACK);

    expect(entry).toMatchObject({
      endpoint: FALLBACK.endpoint,
      request_payload: FALLBACK.requestPayload,
      error: { message: 'no result' },
    });
  });

  test('takes the Axios request over the given fallback', async () => {
    const error = await fetchAxiosError(async () =>
      axios.post(ROUTES_URL, REQUEST_BODY),
    );

    const entry = buildErrorLogEntry(error, FALLBACK);

    expect(entry).toMatchObject({
      endpoint: ROUTES_URL,
      request_payload: REQUEST_BODY,
    });
  });
});

describe('the stored error logs', () => {
  test('hold every entry in one file', async () => {
    const puts = serveBlobPuts();
    const entries = [
      buildErrorLogEntry(new Error('first'), FALLBACK),
      buildErrorLogEntry(new Error('second'), FALLBACK),
    ];

    await storeErrorLogs(MESSAGE_PATHNAME, entries);

    expect(puts.map(getGunzippedJson)).toEqual([entries]);
  });
});
