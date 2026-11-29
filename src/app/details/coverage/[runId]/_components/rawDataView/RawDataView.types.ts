import type {
  StockTokenFilters,
  StockTokenPageNavEntry,
} from 'src/app/details/coverage/[runId]/_lib/types';
import type { StockToken } from 'src/types/mod';

export type StockTokenPageView = {
  filters: StockTokenFilters;
  chainNames: string[];
  matchingStockTokens: StockToken[];
  matchingCount: number;
  page: number;
  pageCount: number;
  stockTokensOnPage: StockToken[];
  rangeLabel: string;
  pageNavEntries: StockTokenPageNavEntry[];
  getHref: (filters: StockTokenFilters, page: number) => string;
};
