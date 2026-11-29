import type { ChainStatus, StockIssuer } from 'src/constants/mod';

export type StockTokenFilters = {
  stockIssuer: StockIssuer | null;
  chainName: string | null;
  listing: 'listed' | 'unlisted' | null;
  chainStatus: ChainStatus | null;
  pricing: 'priced' | 'unpriced' | null;
  metadata: 'complete' | 'missing' | null;
  search: string;
};

export type StockTokenPageNavEntry = number | 'leading-gap' | 'trailing-gap';
