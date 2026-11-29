import type { StockTokenFilters } from 'src/app/details/coverage/[runId]/_lib/types';
import type { StockToken } from 'src/types/mod';

import {
  LISTING_FILTER_VALUES,
  METADATA_FILTER_VALUES,
  PRICING_FILTER_VALUES,
  STOCK_TOKEN_FILTER_PARAM_BY_FILTER,
} from 'src/app/details/coverage/[runId]/_lib/constants';
import { CHAIN_STATUSES, STOCK_ISSUERS } from 'src/constants/mod';
import { getAllowedValueOrNull } from 'src/helpers/mod';

export function isNonBlankText(text: string | null): text is string {
  return text !== null && /\S/u.test(text);
}

export function hasAllRangoMetadata(
  stockToken: Pick<StockToken, 'rangoSymbol' | 'rangoDecimals' | 'rangoLogo'>,
): boolean {
  return (
    isNonBlankText(stockToken.rangoSymbol) &&
    stockToken.rangoDecimals !== null &&
    isNonBlankText(stockToken.rangoLogo)
  );
}

export function getStockTokenFilters(
  searchParams: URLSearchParams,
): StockTokenFilters {
  return {
    stockIssuer: getAllowedValueOrNull(
      STOCK_ISSUERS,
      searchParams.get(STOCK_TOKEN_FILTER_PARAM_BY_FILTER.stockIssuer),
    ),
    chainName:
      searchParams.get(STOCK_TOKEN_FILTER_PARAM_BY_FILTER.chainName) || null,
    listing: getAllowedValueOrNull(
      LISTING_FILTER_VALUES,
      searchParams.get(STOCK_TOKEN_FILTER_PARAM_BY_FILTER.listing),
    ),
    chainStatus: getAllowedValueOrNull(
      CHAIN_STATUSES,
      searchParams.get(STOCK_TOKEN_FILTER_PARAM_BY_FILTER.chainStatus),
    ),
    pricing: getAllowedValueOrNull(
      PRICING_FILTER_VALUES,
      searchParams.get(STOCK_TOKEN_FILTER_PARAM_BY_FILTER.pricing),
    ),
    metadata: getAllowedValueOrNull(
      METADATA_FILTER_VALUES,
      searchParams.get(STOCK_TOKEN_FILTER_PARAM_BY_FILTER.metadata),
    ),
    search: searchParams.get(STOCK_TOKEN_FILTER_PARAM_BY_FILTER.search) ?? '',
  };
}
