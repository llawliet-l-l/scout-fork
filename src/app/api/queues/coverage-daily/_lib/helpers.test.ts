import type { PGlite } from '@electric-sql/pglite';
import type { MessageMetadata } from '@vercel/queue';
import type { ScheduleQueueMessage } from '@vercel/schedules';
import type { JsonBodyType } from 'msw';
import type {
  BlockchainMeta,
  CompactToken as RangoCompactToken,
  TransactionType,
} from 'rango-sdk';
import type { recordCoverageRun as RecordCoverageRun } from 'src/app/api/queues/coverage-daily/_lib/helpers';
import type {
  BStocksAsset,
  XStocksAsset,
  XStocksDeployment,
} from 'src/test-utils/mod';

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

import { HTTP_INTERNAL_SERVER_ERROR } from 'src/constants/mod';
import {
  buildBStocksStockList,
  serveBStocksStockList,
  server,
  serveXStocksStockList,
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
const XSTOCKS_ASSETS_URL = 'https://api.xstocks.fi/api/v2/public/assets';
const BSTOCKS_TOKENISED_ASSETS_URL =
  'https://www.binance.com/bapi/asset/v2/public/asset/asset/get-tokenised-asset';

type CompactToken = Omit<RangoCompactToken, 'a'> &
  Partial<Pick<RangoCompactToken, 'a'>>;

type MetadataBlockchain = Pick<BlockchainMeta, 'name' | 'enabled'> & {
  type: `${TransactionType}`;
};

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
  serveXStocksStockList([[]]);
  serveBStocksStockList(buildBStocksStockList([]));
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

  test("rejects a second coverage Run at the same scheduled time on its kind and scheduled time, leaving the first Run's rows unchanged", async () => {
    serveXStocksStockList([
      [
        buildXStocksAsset(AAPLX_ID, 'AAPLx', [
          buildEthereumDeployment(AAPLX_EVM_ADDRESS),
        ]),
      ],
    ]);
    await recordCoverageRun(
      buildScheduleMessage(FIRST_EXECUTION_ID),
      buildMessageMetadata(),
    );
    const rowsAfterFirstRun = (await findEveryRowAsText()).toSorted();

    await expect(
      recordCoverageRun(
        buildScheduleMessage(SECOND_EXECUTION_ID, SCHEDULED_AT),
        buildMessageMetadata(),
      ),
    ).rejects.toMatchObject({ constraint: 'run_kind_scheduled_at' });

    expect((await findEveryRowAsText()).toSorted()).toEqual(rowsAfterFirstRun);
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
});

const AAPLX_ID = '9e43a778-fdc8-44f1-87de-f2e7420bb7f7';
const TSLAX_ID = '1b2c3d4e-0000-4000-8000-00000000tsla';
const NVDAX_ID = '5f6a7b8c-0000-4000-8000-00000000nvda';
const AAPLX_EVM_ADDRESS = '0x9d275685dc284c8eb1c79f6aba7a63dc75ec890a';
const TSLAX_EVM_ADDRESS = '0x8ad3c73f833d3f9a523ab01476625f269aeb7cf0';
const NVDAX_EVM_ADDRESS = '0xc845b2894dbddd03858fd2d643b4ef725fe0849d';
const AAPLX_SOLANA_MINT = 'XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp';

function buildXStocksAsset(
  id: string,
  symbol: string,
  deployments: XStocksDeployment[],
): XStocksAsset {
  return { id, name: `${symbol} xStock`, symbol, deployments };
}

function buildEthereumDeployment(address: string): XStocksDeployment {
  return { address, network: 'Ethereum', chainId: 1 };
}

async function findStockCoverage(): Promise<Record<string, unknown>[]> {
  const { rows } = await pglite.query<Record<string, unknown>>(
    `select coverage_run_id, stock_issuer, asset_id, issuer_symbol,
       issuer_network, blockchain, address, is_listed, chain_status,
       rango_price, rango_symbol, rango_decimals, rango_logo, source,
       fetched_at
     from stock_coverage order by asset_id, issuer_network, address`,
  );

  return rows;
}

const AAPLX_RANGO_PRICE = 229.35;
const ETH_AAPLX = {
  b: 'ETH',
  a: AAPLX_EVM_ADDRESS,
  s: 'AAPLx',
  d: 18,
  i: 'https://rango.test/aaplx.png',
  p: AAPLX_RANGO_PRICE,
} satisfies CompactToken;
const UNPRICED_SOLANA_AAPLX = {
  b: 'SOLANA',
  a: AAPLX_SOLANA_MINT,
  s: 'AAPLx',
  d: 8,
  i: 'https://rango.test/aaplx.png',
} satisfies CompactToken;
const AAPLX_TON_ADDRESS = 'EQAaplxTonAddress';

const CHAIN_MAP_CASES: ReadonlyArray<[string, string]> = [
  ['Ethereum', 'ETH'],
  ['BinanceSmartChain', 'BSC'],
  ['Optimism', 'OPTIMISM'],
  ['Arbitrum', 'ARBITRUM'],
  ['Solana', 'SOLANA'],
  ['Ton', 'TON'],
  ['Tron', 'TRON'],
  ['Monad', 'MONAD'],
  ['XLayer', 'XLAYER'],
  ['HyperEVM', 'HYPEREVM'],
  ['BSC', 'BSC'],
];

function buildStockMetadata(
  blockchains: ReadonlyArray<MetadataBlockchain>,
  tokens: ReadonlyArray<CompactToken>,
): JsonBodyType {
  return {
    ...RANGO_METADATA,
    blockchains: [...RANGO_METADATA.blockchains, ...blockchains],
    tokens: [...RANGO_METADATA.tokens, ...tokens],
  };
}

describe('xStocks coverage', () => {
  beforeEach(() => {
    serveRangoMetadata(RANGO_METADATA);
  });

  test('pages through the xStocks Stock List from page 0, 100 per page, and covers every Stock Token on every page', async () => {
    const requests = serveXStocksStockList([
      [
        buildXStocksAsset(AAPLX_ID, 'AAPLx', [
          buildEthereumDeployment(AAPLX_EVM_ADDRESS),
        ]),
      ],
      [
        buildXStocksAsset(TSLAX_ID, 'TSLAx', [
          buildEthereumDeployment(TSLAX_EVM_ADDRESS),
        ]),
      ],
      [
        buildXStocksAsset(NVDAX_ID, 'NVDAx', [
          buildEthereumDeployment(NVDAX_EVM_ADDRESS),
        ]),
      ],
    ]);

    await recordCoverageRun(
      buildScheduleMessage(FIRST_EXECUTION_ID),
      buildMessageMetadata(),
    );

    expect(requests).toEqual([
      { page: '0', pageSize: '100' },
      { page: '1', pageSize: '100' },
      { page: '2', pageSize: '100' },
    ]);
    const coverage = await findStockCoverage();
    expect(
      coverage.map(({ asset_id, address }) => ({ asset_id, address })),
    ).toEqual([
      { asset_id: TSLAX_ID, address: TSLAX_EVM_ADDRESS },
      { asset_id: NVDAX_ID, address: NVDAX_EVM_ADDRESS },
      { asset_id: AAPLX_ID, address: AAPLX_EVM_ADDRESS },
    ]);
  });

  test('covers an asset repeated across pages once', async () => {
    const aaplx = buildXStocksAsset(AAPLX_ID, 'AAPLx', [
      buildEthereumDeployment(AAPLX_EVM_ADDRESS),
    ]);
    serveXStocksStockList([[aaplx], [aaplx]]);

    await recordCoverageRun(
      buildScheduleMessage(FIRST_EXECUTION_ID),
      buildMessageMetadata(),
    );

    const coverage = await findStockCoverage();
    expect(coverage.map(({ asset_id }) => asset_id)).toEqual([AAPLX_ID]);
  });

  test.each(CHAIN_MAP_CASES)(
    'judges a deployment on %s against the Rango chain %s',
    async (network, blockchain) => {
      serveXStocksStockList([
        [
          buildXStocksAsset(AAPLX_ID, 'AAPLx', [
            { address: AAPLX_EVM_ADDRESS, network, chainId: null },
          ]),
        ],
      ]);

      await recordCoverageRun(
        buildScheduleMessage(FIRST_EXECUTION_ID),
        buildMessageMetadata(),
      );

      const coverage = await findStockCoverage();
      expect(
        coverage.map((row) => ({
          issuer_network: row.issuer_network,
          blockchain: row.blockchain,
        })),
      ).toEqual([{ issuer_network: network, blockchain }]);
    },
  );

  test('records Mantle and Ink deployments of one address as unsupported, with no Rango chain', async () => {
    serveXStocksStockList([
      [
        buildXStocksAsset(AAPLX_ID, 'AAPLx', [
          { address: AAPLX_EVM_ADDRESS, network: 'Mantle', chainId: 5000 },
          { address: AAPLX_EVM_ADDRESS, network: 'Ink', chainId: 57073 },
        ]),
      ],
    ]);

    await recordCoverageRun(
      buildScheduleMessage(FIRST_EXECUTION_ID),
      buildMessageMetadata(),
    );

    const coverage = await findStockCoverage();
    expect(
      coverage.map(
        ({ issuer_network, blockchain, is_listed, chain_status }) => ({
          issuer_network,
          blockchain,
          is_listed,
          chain_status,
        }),
      ),
    ).toEqual([
      {
        issuer_network: 'Ink',
        blockchain: null,
        is_listed: false,
        chain_status: 'unsupported',
      },
      {
        issuer_network: 'Mantle',
        blockchain: null,
        is_listed: false,
        chain_status: 'unsupported',
      },
    ]);
  });

  test('fails the run without recording it when a deployment is on an unmapped network', async () => {
    serveXStocksStockList([
      [
        buildXStocksAsset(AAPLX_ID, 'AAPLx', [
          { address: AAPLX_EVM_ADDRESS, network: 'Polygon', chainId: 137 },
        ]),
      ],
    ]);

    await expect(
      recordCoverageRun(
        buildScheduleMessage(FIRST_EXECUTION_ID),
        buildMessageMetadata(),
      ),
    ).rejects.toThrow('Polygon');

    expect(await findAllRuns()).toEqual([]);
  });

  test('fails the run without recording it when an asset has no symbol', async () => {
    const { symbol: _symbol, ...assetWithoutSymbol } = buildXStocksAsset(
      AAPLX_ID,
      'AAPLx',
      [buildEthereumDeployment(AAPLX_EVM_ADDRESS)],
    );
    server.use(
      http.get(XSTOCKS_ASSETS_URL, () =>
        HttpResponse.json({
          nodes: [assetWithoutSymbol],
          page: { hasNextPage: false },
        }),
      ),
    );

    await expect(
      recordCoverageRun(
        buildScheduleMessage(FIRST_EXECUTION_ID),
        buildMessageMetadata(),
      ),
    ).rejects.toThrow('xStocks assets page 0 has an unexpected shape');

    expect(await findAllRuns()).toEqual([]);
  });

  test('records a deployment on a chain Rango has but has not enabled as disabled, and on an enabled one as enabled', async () => {
    serveRangoMetadata(
      buildStockMetadata([{ name: 'BSC', type: 'EVM', enabled: false }], []),
    );
    serveXStocksStockList([
      [
        buildXStocksAsset(AAPLX_ID, 'AAPLx', [
          buildEthereumDeployment(AAPLX_EVM_ADDRESS),
          {
            address: AAPLX_EVM_ADDRESS,
            network: 'BinanceSmartChain',
            chainId: 56,
          },
        ]),
      ],
    ]);

    await recordCoverageRun(
      buildScheduleMessage(FIRST_EXECUTION_ID),
      buildMessageMetadata(),
    );

    const coverage = await findStockCoverage();
    expect(
      coverage.map(({ blockchain, chain_status }) => ({
        blockchain,
        chain_status,
      })),
    ).toEqual([
      { blockchain: 'BSC', chain_status: 'disabled' },
      { blockchain: 'ETH', chain_status: 'enabled' },
    ]);
  });

  test("records a deployment on a mapped chain missing from Rango's metadata as disabled", async () => {
    serveXStocksStockList([
      [
        buildXStocksAsset(AAPLX_ID, 'AAPLx', [
          { address: AAPLX_EVM_ADDRESS, network: 'Arbitrum', chainId: 42161 },
        ]),
      ],
    ]);

    await recordCoverageRun(
      buildScheduleMessage(FIRST_EXECUTION_ID),
      buildMessageMetadata(),
    );

    const coverage = await findStockCoverage();
    expect(
      coverage.map(({ blockchain, chain_status }) => ({
        blockchain,
        chain_status,
      })),
    ).toEqual([{ blockchain: 'ARBITRUM', chain_status: 'disabled' }]);
  });

  test('lists a Stock Token by its chain and address, never by its symbol', async () => {
    serveRangoMetadata(
      buildStockMetadata(
        [],
        [
          { ...ETH_AAPLX, s: 'AAPL' },
          { ...ETH_AAPLX, a: NVDAX_EVM_ADDRESS, s: 'TSLAx' },
        ],
      ),
    );
    serveXStocksStockList([
      [
        buildXStocksAsset(AAPLX_ID, 'AAPLx', [
          buildEthereumDeployment(AAPLX_EVM_ADDRESS),
        ]),
        buildXStocksAsset(TSLAX_ID, 'TSLAx', [
          buildEthereumDeployment(TSLAX_EVM_ADDRESS),
        ]),
      ],
    ]);

    await recordCoverageRun(
      buildScheduleMessage(FIRST_EXECUTION_ID),
      buildMessageMetadata(),
    );

    const coverage = await findStockCoverage();
    expect(
      coverage.map(({ asset_id, is_listed }) => ({ asset_id, is_listed })),
    ).toEqual([
      { asset_id: TSLAX_ID, is_listed: false },
      { asset_id: AAPLX_ID, is_listed: true },
    ]);
  });

  test('lists an EVM Stock Token whose address differs from Rango only in case', async () => {
    serveRangoMetadata(buildStockMetadata([], [ETH_AAPLX]));
    const checksumAddress = '0x9D275685DC284C8EB1C79F6ABA7A63DC75EC890A';
    serveXStocksStockList([
      [
        buildXStocksAsset(AAPLX_ID, 'AAPLx', [
          buildEthereumDeployment(checksumAddress),
        ]),
      ],
    ]);

    await recordCoverageRun(
      buildScheduleMessage(FIRST_EXECUTION_ID),
      buildMessageMetadata(),
    );

    const coverage = await findStockCoverage();
    expect(
      coverage.map(({ address, is_listed }) => ({ address, is_listed })),
    ).toEqual([{ address: checksumAddress, is_listed: true }]);
  });

  test('records each chain of a multi-chain asset with its Rango Price, symbol, decimals and logo, at the Stock List fetch', async () => {
    serveRangoMetadata(
      buildStockMetadata(
        [],
        [
          ETH_AAPLX,
          {
            ...UNPRICED_SOLANA_AAPLX,
            s: 'AAPLX.SOL',
            i: 'https://rango.test/aaplx-sol.png',
          },
        ],
      ),
    );
    serveXStocksStockList([
      [
        buildXStocksAsset(AAPLX_ID, 'AAPLx', [
          buildEthereumDeployment(AAPLX_EVM_ADDRESS),
          { address: AAPLX_SOLANA_MINT, network: 'Solana', chainId: null },
          { address: AAPLX_TON_ADDRESS, network: 'Ton', chainId: null },
        ]),
      ],
    ]);

    await recordCoverageRun(
      buildScheduleMessage(FIRST_EXECUTION_ID),
      buildMessageMetadata(),
    );

    const sharedColumns = {
      coverage_run_id: FIRST_EXECUTION_ID,
      stock_issuer: 'xstocks',
      asset_id: AAPLX_ID,
      issuer_symbol: 'AAPLx',
      chain_status: 'enabled',
      source: 'xstocks',
      fetched_at: expect.any(Date),
    };
    expect(await findStockCoverage()).toEqual([
      {
        ...sharedColumns,
        issuer_network: 'Ethereum',
        blockchain: 'ETH',
        address: AAPLX_EVM_ADDRESS,
        is_listed: true,
        rango_price: AAPLX_RANGO_PRICE,
        rango_symbol: 'AAPLx',
        rango_decimals: 18,
        rango_logo: 'https://rango.test/aaplx.png',
      },
      {
        ...sharedColumns,
        issuer_network: 'Solana',
        blockchain: 'SOLANA',
        address: AAPLX_SOLANA_MINT,
        is_listed: true,
        rango_price: null,
        rango_symbol: 'AAPLX.SOL',
        rango_decimals: 8,
        rango_logo: 'https://rango.test/aaplx-sol.png',
      },
      {
        ...sharedColumns,
        issuer_network: 'Ton',
        blockchain: 'TON',
        address: AAPLX_TON_ADDRESS,
        is_listed: false,
        rango_price: null,
        rango_symbol: null,
        rango_decimals: null,
        rango_logo: null,
      },
    ]);
  });
});

const TSLAB_CODE = 'TSLAB';
const BRKBB_CODE = 'BRKBB';
const TSLAB_BSC_ADDRESS = '0x5b1910eaad6450e50f816082aa078c41f10c292f';
const BRKBB_BSC_ADDRESS = '0xd42890342929f9ee362a8de900b638bc10095346';
const TSLAB_CHECKSUM_ADDRESS = '0x5B1910EAAD6450E50F816082AA078C41F10C292F';
const LOOK_ALIKE_BSC_ADDRESS = '0x00000000000000000000000000000000000ab1e5';
const TSLAB_RANGO_PRICE = 389.01;
const BSC_TSLAB = {
  b: 'BSC',
  a: TSLAB_BSC_ADDRESS,
  s: 'TSLAB',
  d: 18,
  i: 'https://rango.test/tslab.png',
  p: TSLAB_RANGO_PRICE,
} satisfies CompactToken;
const UNPRICED_BSC_BRKBB = {
  b: 'BSC',
  a: BRKBB_BSC_ADDRESS,
  s: 'BRKBB',
  d: 18,
  i: 'https://rango.test/brkbb.png',
} satisfies CompactToken;

const ENABLED_BSC = {
  name: 'BSC',
  type: 'EVM',
  enabled: true,
} satisfies MetadataBlockchain;
const DISABLED_BSC = {
  ...ENABLED_BSC,
  enabled: false,
} satisfies MetadataBlockchain;

function buildBStocksAsset(
  assetCode: string,
  underlyingTicker: string,
  address: string,
  network = 'BSC',
): BStocksAsset {
  return {
    assetCode,
    assetName: `${underlyingTicker} (bStocks)`,
    uq: underlyingTicker,
    caList: [{ network, ca: address }],
  };
}

const BSTOCKS_MATCHING_CASES: ReadonlyArray<
  [
    string,
    MetadataBlockchain,
    CompactToken,
    string,
    { is_listed: boolean; chain_status: string },
  ]
> = [
  [
    'the exact address',
    ENABLED_BSC,
    BSC_TSLAB,
    TSLAB_BSC_ADDRESS,
    { is_listed: true, chain_status: 'enabled' },
  ],
  [
    'a checksum-cased address',
    ENABLED_BSC,
    BSC_TSLAB,
    TSLAB_CHECKSUM_ADDRESS,
    { is_listed: true, chain_status: 'enabled' },
  ],
  [
    'a symbol-only look-alike',
    ENABLED_BSC,
    { ...BSC_TSLAB, a: LOOK_ALIKE_BSC_ADDRESS },
    TSLAB_BSC_ADDRESS,
    { is_listed: false, chain_status: 'enabled' },
  ],
  [
    'a chain Rango does not enable',
    DISABLED_BSC,
    BSC_TSLAB,
    TSLAB_BSC_ADDRESS,
    { is_listed: true, chain_status: 'disabled' },
  ],
];

describe('bStocks coverage', () => {
  beforeEach(() => {
    serveRangoMetadata(RANGO_METADATA);
  });

  test('records one coverage row per bStocks deployment with its asset code as issuer symbol, BSC, Rango Price, symbol, decimals and logo, at the Stock List fetch', async () => {
    serveRangoMetadata(
      buildStockMetadata(
        [ENABLED_BSC],
        [BSC_TSLAB, { ...UNPRICED_BSC_BRKBB, d: 0 }],
      ),
    );
    serveBStocksStockList(
      buildBStocksStockList([
        buildBStocksAsset(TSLAB_CODE, 'TSLA', TSLAB_BSC_ADDRESS),
        buildBStocksAsset(BRKBB_CODE, 'BRK.B', BRKBB_BSC_ADDRESS),
        buildBStocksAsset('NVDAB', 'NVDA', LOOK_ALIKE_BSC_ADDRESS),
      ]),
    );

    await recordCoverageRun(
      buildScheduleMessage(FIRST_EXECUTION_ID),
      buildMessageMetadata(),
    );

    const sharedColumns = {
      coverage_run_id: FIRST_EXECUTION_ID,
      stock_issuer: 'bstocks',
      issuer_network: 'BSC',
      blockchain: 'BSC',
      chain_status: 'enabled',
      source: 'bstocks',
      fetched_at: expect.any(Date),
    };
    expect(await findStockCoverage()).toEqual([
      {
        ...sharedColumns,
        asset_id: BRKBB_CODE,
        issuer_symbol: BRKBB_CODE,
        address: BRKBB_BSC_ADDRESS,
        is_listed: true,
        rango_price: null,
        rango_symbol: 'BRKBB',
        rango_decimals: 0,
        rango_logo: 'https://rango.test/brkbb.png',
      },
      {
        ...sharedColumns,
        asset_id: 'NVDAB',
        issuer_symbol: 'NVDAB',
        address: LOOK_ALIKE_BSC_ADDRESS,
        is_listed: false,
        rango_price: null,
        rango_symbol: null,
        rango_decimals: null,
        rango_logo: null,
      },
      {
        ...sharedColumns,
        asset_id: TSLAB_CODE,
        issuer_symbol: TSLAB_CODE,
        address: TSLAB_BSC_ADDRESS,
        is_listed: true,
        rango_price: TSLAB_RANGO_PRICE,
        rango_symbol: 'TSLAB',
        rango_decimals: 18,
        rango_logo: 'https://rango.test/tslab.png',
      },
    ]);
  });

  test.each(BSTOCKS_MATCHING_CASES)(
    'judges a bStocks Stock Token against %s',
    async (_, bscBlockchain, snapshotToken, address, expectedStatus) => {
      serveRangoMetadata(buildStockMetadata([bscBlockchain], [snapshotToken]));
      serveBStocksStockList(
        buildBStocksStockList([buildBStocksAsset(TSLAB_CODE, 'TSLA', address)]),
      );

      await recordCoverageRun(
        buildScheduleMessage(FIRST_EXECUTION_ID),
        buildMessageMetadata(),
      );

      const coverage = await findStockCoverage();
      expect(
        coverage.map(({ is_listed, chain_status }) => ({
          is_listed,
          chain_status,
        })),
      ).toEqual([expectedStatus]);
    },
  );

  test('fails the run without recording it when a bStocks deployment is on an unmapped network', async () => {
    serveBStocksStockList(
      buildBStocksStockList([
        buildBStocksAsset(TSLAB_CODE, 'TSLA', TSLAB_BSC_ADDRESS, 'opBNB'),
      ]),
    );

    await expect(
      recordCoverageRun(
        buildScheduleMessage(FIRST_EXECUTION_ID),
        buildMessageMetadata(),
      ),
    ).rejects.toThrow('opBNB');

    expect(await findAllRuns()).toEqual([]);
    expect(await findStockCoverage()).toEqual([]);
  });

  test('fails the run without recording it when bStocks answers with a code other than success', async () => {
    serveBStocksStockList({
      code: '100001',
      message: 'Request blocked',
      messageDetail: null,
      data: null,
      success: false,
    });

    await expect(
      recordCoverageRun(
        buildScheduleMessage(FIRST_EXECUTION_ID),
        buildMessageMetadata(),
      ),
    ).rejects.toThrow(
      'bStocks tokenised-asset request failed with code 100001, message: Request blocked, messageDetail: null',
    );

    expect(await findAllRuns()).toEqual([]);
  });

  test('fails the run without recording it when the bStocks envelope has a malformed success flag', async () => {
    serveBStocksStockList({
      code: '000000',
      message: null,
      messageDetail: null,
      data: [buildBStocksAsset(TSLAB_CODE, 'TSLA', TSLAB_BSC_ADDRESS)],
      success: 'true',
    });

    await expect(
      recordCoverageRun(
        buildScheduleMessage(FIRST_EXECUTION_ID),
        buildMessageMetadata(),
      ),
    ).rejects.toThrow(
      'bStocks tokenised-asset response has an unexpected shape',
    );

    expect(await findAllRuns()).toEqual([]);
  });

  test.each<[string, BStocksAsset['caList']]>([
    ['no caList entry', []],
    [
      'two caList entries',
      [
        { network: 'BSC', ca: TSLAB_BSC_ADDRESS },
        { network: 'BSC', ca: LOOK_ALIKE_BSC_ADDRESS },
      ],
    ],
  ])(
    'fails the run without recording it when a bStocks asset has %s',
    async (_, caList) => {
      serveBStocksStockList(
        buildBStocksStockList([
          {
            ...buildBStocksAsset(TSLAB_CODE, 'TSLA', TSLAB_BSC_ADDRESS),
            caList,
          },
        ]),
      );

      await expect(
        recordCoverageRun(
          buildScheduleMessage(FIRST_EXECUTION_ID),
          buildMessageMetadata(),
        ),
      ).rejects.toThrow(
        'bStocks tokenised-asset response has an unexpected shape',
      );

      expect(await findAllRuns()).toEqual([]);
    },
  );
});

function serveFailingSource(url: string): void {
  server.use(
    http.get(
      url,
      () => new HttpResponse(null, { status: HTTP_INTERNAL_SERVER_ERROR }),
    ),
  );
}

const REJECTED_SOURCE_CASES: ReadonlyArray<[string, () => void]> = [
  [
    'the Rango metadata request fails',
    () => serveFailingSource(RANGO_METADATA_URL),
  ],
  [
    'the xStocks Stock List request fails',
    () => serveFailingSource(XSTOCKS_ASSETS_URL),
  ],
  [
    'the bStocks Stock List request fails',
    () => serveFailingSource(BSTOCKS_TOKENISED_ASSETS_URL),
  ],
  [
    'an xStocks deployment is on an unmapped network',
    () =>
      serveXStocksStockList([
        [
          buildXStocksAsset(AAPLX_ID, 'AAPLx', [
            { address: AAPLX_EVM_ADDRESS, network: 'Polygon', chainId: 137 },
          ]),
        ],
      ]),
  ],
  [
    'a bStocks deployment is on an unmapped network',
    () =>
      serveBStocksStockList(
        buildBStocksStockList([
          buildBStocksAsset(TSLAB_CODE, 'TSLA', TSLAB_BSC_ADDRESS, 'opBNB'),
        ]),
      ),
  ],
];

describe('a coverage Run with a rejected source', () => {
  test.each(REJECTED_SOURCE_CASES)(
    'stores nothing in Postgres when %s',
    async (_, serveRejectedSource) => {
      serveRangoMetadata(RANGO_METADATA);
      serveRejectedSource();

      await expect(
        recordCoverageRun(
          buildScheduleMessage(FIRST_EXECUTION_ID),
          buildMessageMetadata(),
        ),
      ).rejects.toThrow();

      expect(await findEveryRowAsText()).toEqual([]);
    },
  );
});

const SLOW_SOURCE_DELAY_MS = 50;

function serveSlowSource(url: string): void {
  server.use(
    http.get(url, async () => {
      await delay(SLOW_SOURCE_DELAY_MS);
    }),
  );
}

async function findFetchedAtMs(source: string): Promise<number> {
  const { rows } = await pglite.query<{ fetched_at: Date }>(
    'select fetched_at from stock_coverage where source = $1',
    [source],
  );

  return Number(rows[0]?.fetched_at);
}

const SLOW_SOURCE_CASES: ReadonlyArray<[string, string, string, string]> = [
  ['xStocks Stock List', XSTOCKS_ASSETS_URL, 'xstocks', 'bstocks'],
  ['bStocks Stock List', BSTOCKS_TOKENISED_ASSETS_URL, 'bstocks', 'xstocks'],
];

describe('the fetched_at of each Stock List', () => {
  test.each(SLOW_SOURCE_CASES)(
    'is later for the %s when that source answers last',
    async (_, slowSourceUrl, slowSource, fastSource) => {
      serveRangoMetadata(RANGO_METADATA);
      serveXStocksStockList([
        [
          buildXStocksAsset(AAPLX_ID, 'AAPLx', [
            buildEthereumDeployment(AAPLX_EVM_ADDRESS),
          ]),
        ],
      ]);
      serveBStocksStockList(
        buildBStocksStockList([
          buildBStocksAsset(TSLAB_CODE, 'TSLA', TSLAB_BSC_ADDRESS),
        ]),
      );
      serveSlowSource(slowSourceUrl);

      await recordCoverageRun(
        buildScheduleMessage(FIRST_EXECUTION_ID),
        buildMessageMetadata(),
      );

      expect(await findFetchedAtMs(slowSource)).toBeGreaterThan(
        await findFetchedAtMs(fastSource),
      );
    },
  );
});
