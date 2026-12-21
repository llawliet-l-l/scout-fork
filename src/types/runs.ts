import type { RUN_KINDS } from 'src/constants/mod';

type Run = CoverageRun;

export type CoverageRun = {
  kind: 'coverage';
  runId: string;
  scheduledAt: string;
  executedAt: string;
};

export type RunsPage = {
  runs: Run[];
  totalRuns: number;
};

export type RunKind = (typeof RUN_KINDS)[number];
