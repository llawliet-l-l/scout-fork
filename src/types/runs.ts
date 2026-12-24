import type { RUN_KINDS } from 'src/constants/mod';
import type { StockIssuer } from 'src/types/sources';

type Run = CoverageRun | QuotesRun;

export type CoverageRun = {
  kind: 'coverage';
  runId: string;
  scheduledAt: string;
  executedAt: string;
  stockTokenCountsByScope: Readonly<Record<ReportScope, StockTokenCounts>>;
};

export type QuotesRun = {
  kind: 'quotes';
  runId: string;
  scheduledAt: string;
  executedAt: string;
  stockTokenCountsByScope?: never;
};

export type RunsPage = {
  runs: Run[];
  totalRuns: number;
};

export type ReportScope = StockIssuer | 'combined';

export type StockTokenCounts = {
  listedOnEnabledChain: number;
  onEnabledOrUnsupportedChain: number;
  onDisabledChain: number;
  listedWithRangoPrice: number;
  listed: number;
  listedWithAllMetadata: number;
};

export type RunKind = (typeof RUN_KINDS)[number];
