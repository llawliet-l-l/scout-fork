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
  {
    id: 'route-availability',
    title: 'Route Availability',
    scheduleKind: 'quotes',
    isEnabled: true,
  },
  {
    id: 'cost',
    title: 'Cost',
    scheduleKind: 'quotes',
    isEnabled: false,
  },
  {
    id: 'performance',
    title: 'Performance',
    scheduleKind: 'quotes',
    isEnabled: false,
  },
];
