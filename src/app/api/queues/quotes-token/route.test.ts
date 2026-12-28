import type { QuotesTokenMessage } from 'src/services/quotesRuns/mod';

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { HTTP_INTERNAL_SERVER_ERROR } from 'src/constants/mod';
import {
  buildDeliveryRequest,
  getGunzippedJson,
  serveBlobPuts,
  stubBlobCredentials,
} from 'src/test-utils/mod';

const MESSAGE = {
  quotesRunId: 'exec_1',
  scheduledAt: '2026-11-14T03:00:00.000Z',
  chunkIndex: 4,
  testCases: [
    {
      sourceBlockchain: 'ETH',
      sourceAddress: null,
      sourceSymbol: 'ETH',
      destinationBlockchain: 'ETH',
      destinationAddress: '0x0000000000000000000000000000000000000001',
      destinationSymbol: 'STK1x',
      amount: '0.033333333',
    },
  ],
} satisfies QuotesTokenMessage;

beforeEach(() => {
  stubBlobCredentials();
  vi.stubEnv('DATABASE_URL', undefined);
  vi.stubEnv('VERCEL_REGION', 'fra1');
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('POST /api/queues/quotes-token', () => {
  test("stores a failed Delivery's error under its hour, quotes Run and chunk, then fails the Delivery with that error", async () => {
    const puts = serveBlobPuts();
    const report = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { POST } = await import('src/app/api/queues/quotes-token/route');

    const response = await POST(buildDeliveryRequest('quotes-token', MESSAGE));

    expect(response.status).toBe(HTTP_INTERNAL_SERVER_ERROR);
    expect(report.mock.calls).toEqual([
      [expect.any(String), new Error('DATABASE_URL is not set')],
    ]);
    expect(puts.map(({ pathname }) => pathname)).toEqual([
      'errors/quotes-token/2026-11-14T03/exec_1/4.json.gz',
    ]);
    expect(puts.map(getGunzippedJson)).toMatchObject([
      [
        {
          endpoint: '/api/queues/quotes-token',
          request_payload: MESSAGE,
          error: { message: 'DATABASE_URL is not set' },
        },
      ],
    ]);
  });
});
