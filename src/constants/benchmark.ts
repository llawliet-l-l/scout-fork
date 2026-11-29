import type { BenchmarkCategory } from 'src/types/mod';

export const BENCHMARK_CATEGORIES: readonly [
  BenchmarkCategory & { isEnabled: true },
  ...BenchmarkCategory[],
] = [
  {
    id: 'coverage',
    title: 'Coverage',
    scheduleKind: 'coverage',
    isEnabled: true,
  },
];
