import type { RunKind } from 'src/types/runs';

export type BenchmarkCategoryId = 'coverage';

export type BenchmarkCategory = {
  id: BenchmarkCategoryId;
  scheduleKind: RunKind;
};
