import type { StockTokenFilters } from 'src/app/details/coverage/[runId]/_lib/types';
import type { ChainStatus } from 'src/constants/mod';

export const STOCK_TOKEN_FILTER_PARAM_BY_FILTER: Readonly<
  Record<keyof StockTokenFilters, string>
> = {
  stockIssuer: 'issuer',
  chainName: 'chain',
  listing: 'listed',
  chainStatus: 'chainStatus',
  pricing: 'priced',
  metadata: 'metadata',
  search: 'search',
};

export const CHAIN_STATUS_TITLE_BY_CHAIN_STATUS: Readonly<
  Record<ChainStatus, string>
> = {
  enabled: 'Enabled Chain',
  disabled: 'Disabled Chain',
  unsupported: 'Unsupported Chain',
};

export const LISTING_FILTER_VALUES: ReadonlyArray<'listed' | 'unlisted'> = [
  'listed',
  'unlisted',
];
export const PRICING_FILTER_VALUES: ReadonlyArray<'priced' | 'unpriced'> = [
  'priced',
  'unpriced',
];
export const METADATA_FILTER_VALUES: ReadonlyArray<'complete' | 'missing'> = [
  'complete',
  'missing',
];
