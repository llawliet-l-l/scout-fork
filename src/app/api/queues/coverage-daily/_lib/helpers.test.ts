import type { PGlite } from '@electric-sql/pglite';
import type { MessageMetadata } from '@vercel/queue';
import type { ScheduleQueueMessage } from '@vercel/schedules';
import type { JsonBodyType } from 'msw';
import type { CompactToken as RangoCompactToken } from 'rango-sdk';
import type { recordCoverageRun as RecordCoverageRun } from 'src/app/api/queues/coverage-daily/_lib/helpers';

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

import { HTTP_INTERNAL_SERVER_ERROR } from 'src/constants/mod';
import {
  server,
  startTestDatabase,
  TEST_DATABASE_URL,
} from 'src/test-utils/mod';

const FIRST_EXECUTION_ID = 'exec_coverage_2026_11_14';
const SECOND_EXECUTION_ID = 'exec_coverage_2026_11_15';
const SCHEDULED_AT = '2026-11-14T02:00:00.000Z';
const SECOND_SCHEDULED_AT = '2026-11-15T02:00:00.000Z';
const HANDLER_STARTED_AT = '2026-11-14T02:01:00.000Z';
const RANGO_ANSWERED_AT = '2026-11-14T02:03:00.000Z';
const RANGO_API_KEY = 'test-rango-api-key';
const RANGO_API_BASE_URL = 'https://rango.test';
const RANGO_METADATA_URL = `${RANGO_API_BASE_URL}/meta/compact`;

type CompactToken = Omit<RangoCompactToken, 'a'> &
  Partial<Pick<RangoCompactToken, 'a'>>;

const ETH_NATIVE_COIN = {
  b: 'ETH',
  s: 'ETH',
  n: 'Ethereum',
  d: 18,
  i: 'https://rango.test/eth.png',
  p: 3105.42,
} satisfies CompactToken;
const SOLANA_NATIVE_COIN = {
  b: 'SOLANA',
  s: 'SOL',
  d: 9,
  i: 'https://rango.test/sol.png',
  p: 151.07,
} satisfies CompactToken;
const UNPRICED_NATIVE_COIN = {
  b: 'TON',
  s: 'TON',
  d: 9,
  i: 'https://rango.test/ton.png',
} satisfies CompactToken;
const BSC_NATIVE_COIN = {
  b: 'BSC',
  s: 'BNB',
  d: 18,
  i: 'https://rango.test/bnb.png',
  p: 612.5,
} satisfies CompactToken;
const ETH_USDC = {
  b: 'ETH',
  a: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
  s: 'USDC',
  d: 6,
  i: 'https://rango.test/usdc.png',
  p: 1,
} satisfies CompactToken;
const RANGO_METADATA = {
  blockchains: [
    { name: 'ETH', type: 'EVM', chainId: '0x1', enabled: true },
    { name: 'SOLANA', type: 'SOLANA', chainId: 'mainnet-beta', enabled: true },
    { name: 'TON', type: 'TON', chainId: '-239', enabled: true },
  ],
  tokens: [ETH_NATIVE_COIN, ETH_USDC, SOLANA_NATIVE_COIN, UNPRICED_NATIVE_COIN],
  popularTokens: [ETH_USDC],
  swappers: [{ id: 'UniswapV3', title: 'Uniswap V3', types: ['DEX'] }],
};

let recordCoverageRun: typeof RecordCoverageRun;
let pglite: PGlite;

beforeAll(async () => {
  vi.stubEnv('DATABASE_URL', TEST_DATABASE_URL);
  vi.stubEnv('RANGO_API_KEY', RANGO_API_KEY);
  vi.stubEnv('RANGO_API_BASE_URL', RANGO_API_BASE_URL);
  vi.resetModules();
  ({ recordCoverageRun } =
    await import('src/app/api/queues/coverage-daily/_lib/helpers'));
});

afterAll(() => {
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  pglite = await startTestDatabase();
});

function serveRangoMetadata(metadata: JsonBodyType): URL[] {
  const requestUrls: URL[] = [];
  server.use(
    http.get(RANGO_METADATA_URL, ({ request }) => {
      requestUrls.push(new URL(request.url));
      return HttpResponse.json(metadata);
    }),
  );

  return requestUrls;
}

function buildScheduleMessage(
  executionId: string,
  scheduledAt = SCHEDULED_AT,
): ScheduleQueueMessage {
  return {
    scheduleId: 'sched_coverage_daily',
    executionId,
    name: 'coverage-daily',
    namespace: 'scout',
    scheduledAt,
    expression: '0 2 * * *',
    source: 'static',
  };
}

function buildMessageMetadata(): MessageMetadata {
  return {
    messageId: 'msg_coverage_daily',
    deliveryCount: 1,
    createdAt: new Date(SCHEDULED_AT),
    expiresAt: new Date('2026-11-15T02:00:00.000Z'),
    topicName: 'coverage-daily',
    consumerGroup: 'coverage-daily',
    region: 'fra1',
  };
}

async function findAllRuns(): Promise<Record<string, unknown>[]> {
  const { rows } = await pglite.query<Record<string, unknown>>(
    `select id, kind, scheduled_at, executed_at
     from run order by id`,
  );

  return rows;
}

async function findEveryRowAsText(): Promise<string[]> {
  const { rows: tables } = await pglite.query<{ table_name: string }>(
    `select table_name from information_schema.tables
     where table_schema = 'public'`,
  );
  const rowTexts: string[] = [];
  for (const { table_name: tableName } of tables) {
    const { rows } = await pglite.query<{ row_text: string }>(
      `select row_to_json(stored_row)::text as row_text
       from "${tableName}" as stored_row`,
    );
    rowTexts.push(...rows.map(({ row_text: rowText }) => rowText));
  }

  return rowTexts;
}

describe('the coverage-daily consumer', () => {
  beforeEach(() => {
    serveRangoMetadata(RANGO_METADATA);
  });

  test('records one completed coverage run for the scheduled execution', async () => {
    const message = buildScheduleMessage(FIRST_EXECUTION_ID);

    await recordCoverageRun(message, buildMessageMetadata());

    const runs = await findAllRuns();
    expect(runs).toEqual([
      {
        id: FIRST_EXECUTION_ID,
        kind: 'coverage',
        scheduled_at: new Date(SCHEDULED_AT),
        executed_at: expect.any(Date),
      },
    ]);
  });

  test('records the Run as executed when its handler started, before any source answered', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(HANDLER_STARTED_AT);
    server.use(
      http.get(RANGO_METADATA_URL, () => {
        vi.setSystemTime(RANGO_ANSWERED_AT);
        return HttpResponse.json(RANGO_METADATA);
      }),
    );

    try {
      await recordCoverageRun(
        buildScheduleMessage(FIRST_EXECUTION_ID),
        buildMessageMetadata(),
      );
    } finally {
      vi.useRealTimers();
    }

    const [coverageRun] = await findAllRuns();
    expect(coverageRun?.executed_at).toEqual(new Date(HANDLER_STARTED_AT));
  });

  test("rejects a duplicate Delivery on the run's primary key, leaving the first Delivery's rows unchanged", async () => {
    const message = buildScheduleMessage(FIRST_EXECUTION_ID);
    await recordCoverageRun(message, buildMessageMetadata());
    const rowsAfterFirstDelivery = (await findEveryRowAsText()).toSorted();
    serveRangoMetadata({
      ...RANGO_METADATA,
      tokens: [...RANGO_METADATA.tokens, BSC_NATIVE_COIN],
    });

    await expect(
      recordCoverageRun(message, buildMessageMetadata()),
    ).rejects.toMatchObject({ constraint: 'run_pkey' });

    expect((await findEveryRowAsText()).toSorted()).toEqual(
      rowsAfterFirstDelivery,
    );
  });

  test('records a separate run for each execution', async () => {
    await recordCoverageRun(
      buildScheduleMessage(FIRST_EXECUTION_ID),
      buildMessageMetadata(),
    );

    await recordCoverageRun(
      buildScheduleMessage(SECOND_EXECUTION_ID, SECOND_SCHEDULED_AT),
      buildMessageMetadata(),
    );

    const runs = await findAllRuns();
    expect(runs.map((run) => run.id)).toEqual([
      FIRST_EXECUTION_ID,
      SECOND_EXECUTION_ID,
    ]);
  });
});

describe('the Rango metadata request', () => {
  test('fetches the Rango metadata once, unfiltered, with the configured key and base URL', async () => {
    const requestUrls = serveRangoMetadata(RANGO_METADATA);

    await recordCoverageRun(
      buildScheduleMessage(FIRST_EXECUTION_ID),
      buildMessageMetadata(),
    );

    expect(requestUrls).toHaveLength(1);
    expect(requestUrls[0]?.origin).toBe(RANGO_API_BASE_URL);
    expect([...(requestUrls[0]?.searchParams ?? [])]).toEqual([
      ['apiKey', RANGO_API_KEY],
    ]);
  });

  test('keeps the API key out of every Postgres row', async () => {
    serveRangoMetadata(RANGO_METADATA);

    await recordCoverageRun(
      buildScheduleMessage(FIRST_EXECUTION_ID),
      buildMessageMetadata(),
    );

    const rowTexts = await findEveryRowAsText();
    expect(rowTexts).not.toHaveLength(0);
    expect(rowTexts.filter((text) => text.includes(RANGO_API_KEY))).toEqual([]);
  });

  test('fails the run without recording it when the request is answered with an error', async () => {
    server.use(
      http.get(RANGO_METADATA_URL, () =>
        HttpResponse.json({}, { status: HTTP_INTERNAL_SERVER_ERROR }),
      ),
    );

    await expect(
      recordCoverageRun(
        buildScheduleMessage(FIRST_EXECUTION_ID),
        buildMessageMetadata(),
      ),
    ).rejects.toThrow();

    expect(await findAllRuns()).toEqual([]);
  });
});
