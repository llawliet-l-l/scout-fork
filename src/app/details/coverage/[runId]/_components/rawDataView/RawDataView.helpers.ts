import type { ReadonlyURLSearchParams } from 'next/navigation';
import type { StockTokenPageView } from 'src/app/details/coverage/[runId]/_components/rawDataView/RawDataView.types';
import type {
  StockTokenFilters,
  StockTokenPageNavEntry,
} from 'src/app/details/coverage/[runId]/_lib/types';
import type { RunStockTokens, StockToken } from 'src/types/mod';

import { isAxiosError } from 'axios';

import {
  NEARBY_PAGE_SPAN,
  rowNumberFormat,
  STOCK_TOKEN_PAGE_PARAM,
  STOCK_TOKENS_PER_PAGE,
} from 'src/app/details/coverage/[runId]/_components/rawDataView/RawDataView.constants';
import { STOCK_TOKEN_FILTER_PARAM_BY_FILTER } from 'src/app/details/coverage/[runId]/_lib/constants';
import {
  getStockTokenFilters,
  hasAllRangoMetadata,
} from 'src/app/details/coverage/[runId]/_lib/helpers';
import {
  FIRST_PAGE,
  HTTP_NOT_FOUND,
  PAGE_NUMBER_PATTERN,
} from 'src/constants/mod';
import { httpClient } from 'src/services/httpClient/mod';

export function getStockTokenPageView(
  pathname: string,
  searchParams: URLSearchParams | ReadonlyURLSearchParams,
  stockTokens: StockToken[],
): StockTokenPageView {
  const filters = getStockTokenFilters(new URLSearchParams(searchParams));
  const matchingStockTokens = getMatchingStockTokens(stockTokens, filters);
  const matchingCount = matchingStockTokens.length;
  const pageCount = Math.ceil(matchingCount / STOCK_TOKENS_PER_PAGE);
  const page = getStockTokenPage(searchParams, pageCount);
  const firstRowIndex = (page - 1) * STOCK_TOKENS_PER_PAGE;

  return {
    filters,
    chainNames: getDistinctChainNames(stockTokens),
    matchingStockTokens,
    matchingCount,
    page,
    pageCount,
    stockTokensOnPage: matchingStockTokens.slice(
      firstRowIndex,
      firstRowIndex + STOCK_TOKENS_PER_PAGE,
    ),
    rangeLabel: getStockTokenPageRangeLabel(page, matchingCount),
    pageNavEntries: getStockTokenPageNavEntries(page, pageCount),
    getHref: (hrefFilters, hrefPage) =>
      getStockTokenPageHref(pathname, hrefFilters, hrefPage),
  };
}

export async function fetchRunStockTokensOrNull(
  runId: string,
): Promise<RunStockTokens | null> {
  try {
    const { data } = await httpClient.get<RunStockTokens>(
      `/api/runs/${encodeURIComponent(runId)}/stock-tokens`,
    );

    return data;
  } catch (error) {
    if (isAxiosError(error) && error.response) {
      if (error.response.status === HTTP_NOT_FOUND) {
        return null;
      }
      throw new Error(
        `The Stock Tokens failed to load (HTTP ${error.response.status}).`,
      );
    }
    throw error;
  }
}

function getMatchingStockTokens(
  stockTokens: StockToken[],
  filters: StockTokenFilters,
): StockToken[] {
  const searchText = filters.search.trim().toLowerCase();

  return stockTokens.filter((stockToken) => {
    const isPriced = stockToken.rangoPrice !== null;
    const chainName = getChainName(stockToken);
    const isSearchMatch =
      searchText === '' ||
      [stockToken.assetId, stockToken.address, chainName]
        .join('\n')
        .toLowerCase()
        .includes(searchText);

    return (
      (filters.stockIssuer === null ||
        stockToken.stockIssuer === filters.stockIssuer) &&
      (filters.chainName === null || chainName === filters.chainName) &&
      (filters.listing === null ||
        stockToken.isListed === (filters.listing === 'listed')) &&
      (filters.chainStatus === null ||
        stockToken.chainStatus === filters.chainStatus) &&
      (filters.pricing === null ||
        isPriced === (filters.pricing === 'priced')) &&
      (filters.metadata === null ||
        (stockToken.isListed &&
          hasAllRangoMetadata(stockToken) ===
            (filters.metadata === 'complete'))) &&
      isSearchMatch
    );
  });
}

function getChainName(stockToken: StockToken): string {
  return stockToken.blockchain ?? stockToken.issuerNetwork;
}

function getDistinctChainNames(stockTokens: StockToken[]): string[] {
  return [...new Set(stockTokens.map(getChainName))].sort();
}

function getStockTokenPage(
  searchParams: URLSearchParams | ReadonlyURLSearchParams,
  pageCount: number,
): number {
  const pageText = searchParams.get(STOCK_TOKEN_PAGE_PARAM) ?? '';
  const requestedPage = PAGE_NUMBER_PATTERN.test(pageText)
    ? Number(pageText)
    : FIRST_PAGE;

  return Math.max(FIRST_PAGE, Math.min(requestedPage, pageCount));
}

function getStockTokenPageRangeLabel(
  page: number,
  matchingCount: number,
): string {
  const firstRowNumber = (page - 1) * STOCK_TOKENS_PER_PAGE + 1;
  const lastRowNumber = Math.min(page * STOCK_TOKENS_PER_PAGE, matchingCount);

  return `${rowNumberFormat.format(firstRowNumber)}–${rowNumberFormat.format(lastRowNumber)} of ${rowNumberFormat.format(matchingCount)}`;
}

function getStockTokenPageNavEntries(
  page: number,
  pageCount: number,
): StockTokenPageNavEntry[] {
  const listedPages = [
    ...new Set([
      FIRST_PAGE,
      ...Array.from(
        { length: NEARBY_PAGE_SPAN * 2 + 1 },
        (_, index) => page - NEARBY_PAGE_SPAN + index,
      ),
      pageCount,
    ]),
  ]
    .filter((listedPage) => listedPage >= FIRST_PAGE && listedPage <= pageCount)
    .sort((left, right) => left - right);
  const pageNavEntries: StockTokenPageNavEntry[] = [];
  for (const listedPage of listedPages) {
    const previousPage = pageNavEntries.at(-1);
    if (typeof previousPage === 'number') {
      if (listedPage - previousPage === 2) {
        pageNavEntries.push(previousPage + 1);
      } else if (listedPage - previousPage > 2) {
        pageNavEntries.push(
          listedPage <= page ? 'leading-gap' : 'trailing-gap',
        );
      }
    }
    pageNavEntries.push(listedPage);
  }

  return pageNavEntries;
}

function getStockTokenPageHref(
  pathname: string,
  filters: StockTokenFilters,
  page: number,
): string {
  const hrefSearchParams = new URLSearchParams();
  for (const filter of Object.keys(STOCK_TOKEN_FILTER_PARAM_BY_FILTER).filter(
    isStockTokenFilter,
  )) {
    const filterValue = filters[filter];
    if (filterValue) {
      hrefSearchParams.set(
        STOCK_TOKEN_FILTER_PARAM_BY_FILTER[filter],
        filterValue,
      );
    }
  }
  if (page !== FIRST_PAGE) {
    hrefSearchParams.set(STOCK_TOKEN_PAGE_PARAM, String(page));
  }
  const queryText = hrefSearchParams.toString();

  return queryText ? `${pathname}?${queryText}` : pathname;
}

function isStockTokenFilter(name: string): name is keyof StockTokenFilters {
  return name in STOCK_TOKEN_FILTER_PARAM_BY_FILTER;
}
