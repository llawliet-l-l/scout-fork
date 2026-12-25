import type { stockCoverage } from 'src/services/database/mod';

export type StockListColumns = Pick<
  typeof stockCoverage.$inferInsert,
  'coverageRunId' | 'fetchedAt'
>;
