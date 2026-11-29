import type { ReportScope } from 'src/types/mod';

type MetricId =
  | 'listing-coverage'
  | 'metadata-coverage'
  | 'metadata-accuracy'
  | 'price-coverage'
  | 'price-accuracy';

/*
 * When the denominator is 0 there is nothing to measure, so `ratio` is null and
 * `outcome` is 'no-data' instead of 'met' or 'missed'.
 */
export type MetricMeasurement = {
  numerator: number;
  denominator: number;
  ratio: number | null;
  outcome: 'met' | 'missed' | 'no-data';
};

type MetricReport =
  | {
      metricId: MetricId;
      title: string;
      target: number;
      isEnabled: true;
      measurementByScope: Readonly<Record<ReportScope, MetricMeasurement>>;
    }
  | { metricId: MetricId; title: string; isEnabled: false };

export type CoverageReport = {
  metrics: MetricReport[];
  onDisabledChainStockTokenCountByScope: Readonly<Record<ReportScope, number>>;
};
