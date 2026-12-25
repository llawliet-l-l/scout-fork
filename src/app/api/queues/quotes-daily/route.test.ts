import type { ScheduleQueueMessage } from '@vercel/schedules';

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { HTTP_INTERNAL_SERVER_ERROR } from 'src/constants/mod';
import {
  buildDeliveryRequest,
  getGunzippedJson,
  serveBlobPuts,
  stubBlobCredentials,
} from 'src/test-utils/mod';

const MESSAGE = {
  scheduleId: 'sched_quotes_daily',
  executionId: 'exec_1',
  name: 'quotes-daily',
  namespace: 'scout',
  scheduledAt: '2026-11-14T03:00:00.000Z',
  expression: '0 3 * * *',
  source: 'static',
} satisfies ScheduleQueueMessage;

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

describe('POST /api/queues/quotes-daily', () => {
  test("stores a failed Delivery's error under its hour and execution, then fails the Delivery with that error", async () => {
    const puts = serveBlobPuts();
    const report = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { POST } = await import('src/app/api/queues/quotes-daily/route');

    const response = await POST(buildDeliveryRequest('quotes-daily', MESSAGE));

    expect(response.status).toBe(HTTP_INTERNAL_SERVER_ERROR);
    expect(report.mock.calls).toEqual([
      [expect.any(String), new Error('DATABASE_URL is not set')],
    ]);
    expect(puts.map(({ pathname }) => pathname)).toEqual([
      'errors/quotes-daily/2026-11-14T03/exec_1.json.gz',
    ]);
    expect(puts.map(getGunzippedJson)).toMatchObject([
      [
        {
          endpoint: '/api/queues/quotes-daily',
          request_payload: MESSAGE,
          error: { message: 'DATABASE_URL is not set' },
        },
      ],
    ]);
  });
});
