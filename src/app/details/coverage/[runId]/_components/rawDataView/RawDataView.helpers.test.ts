import type { StockTokenPageView } from 'src/app/details/coverage/[runId]/_components/rawDataView/RawDataView.types';
import type { RunStockTokens, StockToken } from 'src/types/mod';

import { http, HttpResponse } from 'msw';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import { STOCK_TOKENS_PER_PAGE } from 'src/app/details/coverage/[runId]/_components/rawDataView/RawDataView.constants';
import {
  fetchRunStockTokensOrNull,
  getStockTokenPageView,
} from 'src/app/details/coverage/[runId]/_components/rawDataView/RawDataView.helpers';
import {
  FIRST_PAGE,
  HTTP_INTERNAL_SERVER_ERROR,
  HTTP_NOT_FOUND,
} from 'src/constants/mod';
import { httpClient } from 'src/services/httpClient/mod';
import { server } from 'src/test-utils/mod';

const MATCHING_COUNT = 4512;
const LAST_PAGE = 46;
const PAGE_3 = 3;
const PAGE_4 = 4;
const PAGE_10 = 10;
const PAGE_PAST_THE_END = 99;
const FEW_PAGE_COUNT = 5;
const RUN_STOCK_TOKEN_COUNT = 16_800;
const PAGE_11 = 11;
const PATHNAME = '/details/coverage/run-1';

const SUPPORTED_CHAIN_STOCK_TOKEN: StockToken = {
  stockIssuer: 'xstocks',
  assetId: 'AAPLx',
  issuerNetwork: 'Ethereum',
  blockchain: 'ETH',
  address: '0xaapl',
  isListed: true,
  chainStatus: 'enabled',
  rangoPrice: null,
  rangoSymbol: 'AAPLx',
  rangoDecimals: 18,
  rangoLogo: 'https://rango.test/logos/aaplx.png',
};
const UNSUPPORTED_CHAIN_STOCK_TOKEN: StockToken = {
  stockIssuer: 'bstocks',
  assetId: 'TSLAb',
  issuerNetwork: 'Ink',
  blockchain: null,
  address: '0xtsla',
  isListed: false,
  chainStatus: 'unsupported',
  rangoPrice: null,
  rangoSymbol: null,
  rangoDecimals: null,
  rangoLogo: null,
};
const STOCK_TOKENS = [
  SUPPORTED_CHAIN_STOCK_TOKEN,
  UNSUPPORTED_CHAIN_STOCK_TOKEN,
];

function buildStockTokens(count: number): StockToken[] {
  return Array.from({ length: count }, (_, index) => ({
    ...SUPPORTED_CHAIN_STOCK_TOKEN,
    assetId: `ASSET${index}`,
  }));
}

function getView(query: string, stockTokens: StockToken[]): StockTokenPageView {
  return getStockTokenPageView(
    PATHNAME,
    new URLSearchParams(query),
    stockTokens,
  );
}

function getPageNavEntriesText(page: number, pageCount: number): string {
  const { pageNavEntries } = getView(
    `page=${page}`,
    buildStockTokens(pageCount * STOCK_TOKENS_PER_PAGE),
  );

  return pageNavEntries
    .map((pageNavEntry) =>
      typeof pageNavEntry === 'number' ? String(pageNavEntry) : '…',
    )
    .join(' ');
}

function getMatchingAssetIds(query: string): string[] {
  return getView(query, STOCK_TOKENS).stockTokensOnPage.map(
    ({ assetId }) => assetId,
  );
}

describe('the raw-data page count', () => {
  test.each([
    ['is zero when no Stock Tokens match', 0, 0],
    ['counts a part-filled last page', MATCHING_COUNT, LAST_PAGE],
    ['counts a full last page once', STOCK_TOKENS_PER_PAGE * 2, 2],
  ])('%s', (_, matchingCount, pageCount) => {
    const view = getView('', buildStockTokens(matchingCount));

    expect(view.pageCount).toBe(pageCount);
  });
});

describe('the raw-data page shown', () => {
  function getPage(query: string, matchingCount: number): number {
    return getView(query, buildStockTokens(matchingCount)).page;
  }

  test('is page 1 when the URL names no page', () => {
    expect(getPage('', MATCHING_COUNT)).toBe(1);
  });

  test('is the page the URL names', () => {
    expect(getPage(`page=${PAGE_3}`, MATCHING_COUNT)).toBe(PAGE_3);
  });

  test.each([
    ['an empty page', 'page='],
    ['page zero', 'page=0'],
    ['a negative page', 'page=-2'],
    ['a fractional page', 'page=1.5'],
    ['a non-numeric page', 'page=two'],
  ])('is page 1 for %s', (_, query) => {
    expect(getPage(query, MATCHING_COUNT)).toBe(1);
  });

  test('is the last page when the page is past the end', () => {
    expect(getPage(`page=${PAGE_PAST_THE_END}`, MATCHING_COUNT)).toBe(
      LAST_PAGE,
    );
  });

  test('is page 1 when no Stock Tokens match', () => {
    expect(getPage(`page=${PAGE_3}`, 0)).toBe(1);
  });
});

describe('the Stock Tokens on a raw-data page', () => {
  const halfPage = STOCK_TOKENS_PER_PAGE / 2;
  const stockTokens = buildStockTokens(STOCK_TOKENS_PER_PAGE * 2 + halfPage);

  test('are the page-sized slice the page covers', () => {
    const { stockTokensOnPage } = getView('page=2', stockTokens);

    expect(stockTokensOnPage).toEqual(
      stockTokens.slice(STOCK_TOKENS_PER_PAGE, -halfPage),
    );
  });

  test('are the remainder on the last page', () => {
    const { stockTokensOnPage } = getView(`page=${PAGE_3}`, stockTokens);

    expect(stockTokensOnPage).toEqual(stockTokens.slice(-halfPage));
  });
});

describe('the raw-data page nav', () => {
  test('lists every page when there are only a few', () => {
    expect(getPageNavEntriesText(2, FEW_PAGE_COUNT)).toBe('1 2 3 4 5');
  });

  test('lists the first, last and nearby pages with gaps between', () => {
    expect(getPageNavEntriesText(PAGE_10, LAST_PAGE)).toBe('1 … 9 10 11 … 46');
  });

  test('shows a lone skipped page instead of a gap', () => {
    expect(getPageNavEntriesText(PAGE_4, LAST_PAGE)).toBe('1 2 3 4 5 … 46');
  });

  test('names each gap by its side of the current page', () => {
    const { pageNavEntries } = getView(
      `page=${PAGE_10}`,
      buildStockTokens(LAST_PAGE * STOCK_TOKENS_PER_PAGE),
    );

    expect(
      pageNavEntries.filter((pageNavEntry) => typeof pageNavEntry !== 'number'),
    ).toEqual(['leading-gap', 'trailing-gap']);
  });

  test('has no gap before the nearby pages on the first page', () => {
    expect(getPageNavEntriesText(1, LAST_PAGE)).toBe('1 2 … 46');
  });

  test('has no gap after the nearby pages on the last page', () => {
    expect(getPageNavEntriesText(LAST_PAGE, LAST_PAGE)).toBe('1 … 45 46');
  });

  test('lists the one page when everything fits on it', () => {
    expect(getPageNavEntriesText(1, 1)).toBe('1');
  });
});

describe('the raw-data page URL', () => {
  test.each([
    [
      'keeps the filters and sets the page',
      'issuer=xstocks',
      PAGE_3,
      '/details/coverage/run-1?issuer=xstocks&page=3',
    ],
    [
      'leaves the page out for page 1',
      'issuer=xstocks&page=3',
      1,
      '/details/coverage/run-1?issuer=xstocks',
    ],
    [
      'is the bare path for page 1 with no filters',
      'page=3',
      1,
      '/details/coverage/run-1',
    ],
  ])('%s', (_, query, page, expectedHref) => {
    const { filters, getHref } = getView(query, STOCK_TOKENS);

    const href = getHref(filters, page);

    expect(href).toBe(expectedHref);
  });
});

describe('a raw-data filter change', () => {
  test('goes back to page 1', () => {
    const { filters, getHref } = getView('page=3&issuer=xstocks', STOCK_TOKENS);

    const href = getHref({ ...filters, listing: 'listed' }, FIRST_PAGE);

    expect(href).toBe('/details/coverage/run-1?issuer=xstocks&listed=listed');
  });

  test('removes a cleared filter', () => {
    const { filters, getHref } = getView('issuer=xstocks&page=2', STOCK_TOKENS);

    const href = getHref({ ...filters, stockIssuer: null }, FIRST_PAGE);

    expect(href).toBe('/details/coverage/run-1');
  });
});

describe('the raw-data page range label', () => {
  test.each([
    [
      'names the rows on the page and the matching total',
      PAGE_3,
      MATCHING_COUNT,
      '201–300 of 4,512',
    ],
    [
      'ends at the matching total on the last page',
      LAST_PAGE,
      MATCHING_COUNT,
      '4,501–4,512 of 4,512',
    ],
    [
      'groups thousands in the row numbers',
      PAGE_11,
      RUN_STOCK_TOKEN_COUNT,
      '1,001–1,100 of 16,800',
    ],
  ])('%s', (_, page, matchingCount, rangeLabel) => {
    const view = getView(`page=${page}`, buildStockTokens(matchingCount));

    expect(view.rangeLabel).toBe(rangeLabel);
  });
});

describe('the raw-data chain filter', () => {
  test('offers the issuer network of a Stock Token with no Rango chain', () => {
    const { chainNames } = getView('', STOCK_TOKENS);

    expect(chainNames).toEqual(['ETH', 'Ink']);
  });

  test('matches a Stock Token with no Rango chain by its issuer network', () => {
    const assetIds = getMatchingAssetIds('chain=Ink');

    expect(assetIds).toEqual(['TSLAb']);
  });

  test('matches a Stock Token with a Rango chain by that chain', () => {
    const assetIds = getMatchingAssetIds('chain=ETH');

    expect(assetIds).toEqual(['AAPLx']);
  });
});

describe('the raw-data metadata filter', () => {
  const ALL_METADATA_STOCK_TOKEN: StockToken = {
    ...SUPPORTED_CHAIN_STOCK_TOKEN,
    assetId: 'ALL',
  };
  const ZERO_DECIMALS_STOCK_TOKEN: StockToken = {
    ...SUPPORTED_CHAIN_STOCK_TOKEN,
    assetId: 'ZERO_DECIMALS',
    rangoDecimals: 0,
  };
  const NO_DECIMALS_STOCK_TOKEN: StockToken = {
    ...SUPPORTED_CHAIN_STOCK_TOKEN,
    assetId: 'NO_DECIMALS',
    rangoDecimals: null,
  };
  const NO_SYMBOL_STOCK_TOKEN: StockToken = {
    ...SUPPORTED_CHAIN_STOCK_TOKEN,
    assetId: 'NO_SYMBOL',
    rangoSymbol: null,
  };
  const BLANK_SYMBOL_STOCK_TOKEN: StockToken = {
    ...SUPPORTED_CHAIN_STOCK_TOKEN,
    assetId: 'BLANK_SYMBOL',
    rangoSymbol: ' \t ',
  };
  const EMPTY_LOGO_STOCK_TOKEN: StockToken = {
    ...SUPPORTED_CHAIN_STOCK_TOKEN,
    assetId: 'EMPTY_LOGO',
    rangoLogo: '',
  };
  const BLANK_LOGO_STOCK_TOKEN: StockToken = {
    ...SUPPORTED_CHAIN_STOCK_TOKEN,
    assetId: 'BLANK_LOGO',
    rangoLogo: '  ',
  };
  const UNLISTED_WITH_METADATA_STOCK_TOKEN: StockToken = {
    ...SUPPORTED_CHAIN_STOCK_TOKEN,
    assetId: 'UNLISTED_WITH_METADATA',
    isListed: false,
  };
  const METADATA_STOCK_TOKENS = [
    ALL_METADATA_STOCK_TOKEN,
    ZERO_DECIMALS_STOCK_TOKEN,
    NO_DECIMALS_STOCK_TOKEN,
    NO_SYMBOL_STOCK_TOKEN,
    BLANK_SYMBOL_STOCK_TOKEN,
    EMPTY_LOGO_STOCK_TOKEN,
    BLANK_LOGO_STOCK_TOKEN,
    UNLISTED_WITH_METADATA_STOCK_TOKEN,
    UNSUPPORTED_CHAIN_STOCK_TOKEN,
  ];

  function getMetadataMatchAssetIds(query: string): string[] {
    return getView(query, METADATA_STOCK_TOKENS).stockTokensOnPage.map(
      ({ assetId }) => assetId,
    );
  }

  test('reads complete and missing from the URL', () => {
    expect(getView('metadata=complete', STOCK_TOKENS).filters.metadata).toBe(
      'complete',
    );
    expect(getView('metadata=missing', STOCK_TOKENS).filters.metadata).toBe(
      'missing',
    );
  });

  test('ignores an unknown value in the URL', () => {
    expect(getView('metadata=partial', STOCK_TOKENS).filters.metadata).toBe(
      null,
    );
  });

  test('keeps its value in the page URL', () => {
    const { filters, getHref } = getView('metadata=missing', STOCK_TOKENS);

    expect(getHref(filters, FIRST_PAGE)).toBe(
      '/details/coverage/run-1?metadata=missing',
    );
  });

  test('matches, as complete, Listed Stock Tokens with every piece of metadata, decimals of 0 included', () => {
    const assetIds = getMetadataMatchAssetIds('metadata=complete');

    expect(assetIds).toEqual(['ALL', 'ZERO_DECIMALS']);
  });

  test('matches, as missing, Listed Stock Tokens with null decimals or a null, empty or blank symbol or logo', () => {
    const assetIds = getMetadataMatchAssetIds('metadata=missing');

    expect(assetIds).toEqual([
      'NO_DECIMALS',
      'NO_SYMBOL',
      'BLANK_SYMBOL',
      'EMPTY_LOGO',
      'BLANK_LOGO',
    ]);
  });

  test('matches every Stock Token, unlisted ones included, when off', () => {
    const assetIds = getMetadataMatchAssetIds('');

    expect(assetIds).toEqual(
      METADATA_STOCK_TOKENS.map(({ assetId }) => assetId),
    );
  });
});

describe('the raw-data search', () => {
  test('finds a Stock Token with no Rango chain by its issuer network', () => {
    const assetIds = getMatchingAssetIds('search=ink');

    expect(assetIds).toEqual(['TSLAb']);
  });
});

describe('Run Stock Tokens fetch', () => {
  const TEST_ORIGIN = 'http://localhost';
  const RUN_ID = 'run 1';
  const STOCK_TOKENS_URL = `${TEST_ORIGIN}/api/runs/run%201/stock-tokens`;
  const RUN_STOCK_TOKENS: RunStockTokens = {
    stockTokens: [SUPPORTED_CHAIN_STOCK_TOKEN],
  };

  beforeAll(() => {
    httpClient.defaults.baseURL = TEST_ORIGIN;
  });

  afterAll(() => {
    httpClient.defaults.baseURL = undefined;
  });

  test('returns the Stock Tokens the route sends', async () => {
    server.use(
      http.get(STOCK_TOKENS_URL, () => HttpResponse.json(RUN_STOCK_TOKENS)),
    );

    const runStockTokens = await fetchRunStockTokensOrNull(RUN_ID);

    expect(runStockTokens).toEqual(RUN_STOCK_TOKENS);
  });

  test('is none when the route knows no such coverage Run', async () => {
    server.use(
      http.get(
        STOCK_TOKENS_URL,
        () => new HttpResponse(null, { status: HTTP_NOT_FOUND }),
      ),
    );

    const runStockTokens = await fetchRunStockTokensOrNull(RUN_ID);

    expect(runStockTokens).toBeNull();
  });

  test('throws with the status when the route fails', async () => {
    server.use(
      http.get(
        STOCK_TOKENS_URL,
        () => new HttpResponse(null, { status: HTTP_INTERNAL_SERVER_ERROR }),
      ),
    );

    await expect(fetchRunStockTokensOrNull(RUN_ID)).rejects.toThrow(
      new Error('The Stock Tokens failed to load (HTTP 500).'),
    );
  });
});
