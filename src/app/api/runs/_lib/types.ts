import type { StockIssuer } from 'src/constants/mod';
import type { StockTokenCounts } from 'src/types/mod';

export type StockTokenCountRow = {
  runId: string;
  stockIssuer: StockIssuer | null;
  counts: StockTokenCounts;
};
