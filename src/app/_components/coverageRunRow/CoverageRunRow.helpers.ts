import type { CoverageReport, MetricMeasurement } from 'src/app/_lib/types';
import type { ReportScope, StockTokenCounts } from 'src/types/mod';

import {
  COVERAGE_TARGET,
  METADATA_COVERAGE_TARGET,
} from 'src/app/_components/coverageRunRow/CoverageRunRow.constants';

export function buildCoverageReport(
  countsByScope: Readonly<Record<ReportScope, StockTokenCounts>>,
): CoverageReport {
  const { xstocks, bstocks, combined } = countsByScope;

  return {
    metrics: [
      {
        metricId: 'listing-coverage',
        title: 'Listing Coverage',
        target: COVERAGE_TARGET,
        isEnabled: true,
        measurementByScope: {
          xstocks: buildMetricMeasurement(
            xstocks.listedOnEnabledChain,
            xstocks.onEnabledOrUnsupportedChain,
            COVERAGE_TARGET,
          ),
          bstocks: buildMetricMeasurement(
            bstocks.listedOnEnabledChain,
            bstocks.onEnabledOrUnsupportedChain,
            COVERAGE_TARGET,
          ),
          combined: buildMetricMeasurement(
            combined.listedOnEnabledChain,
            combined.onEnabledOrUnsupportedChain,
            COVERAGE_TARGET,
          ),
        },
      },
      {
        metricId: 'metadata-coverage',
        title: 'Metadata Coverage',
        target: METADATA_COVERAGE_TARGET,
        isEnabled: true,
        measurementByScope: {
          xstocks: buildMetricMeasurement(
            xstocks.listedWithAllMetadata,
            xstocks.listed,
            METADATA_COVERAGE_TARGET,
          ),
          bstocks: buildMetricMeasurement(
            bstocks.listedWithAllMetadata,
            bstocks.listed,
            METADATA_COVERAGE_TARGET,
          ),
          combined: buildMetricMeasurement(
            combined.listedWithAllMetadata,
            combined.listed,
            METADATA_COVERAGE_TARGET,
          ),
        },
      },
      {
        metricId: 'metadata-accuracy',
        title: 'Metadata Accuracy',
        isEnabled: false,
      },
      {
        metricId: 'price-coverage',
        title: 'Price Coverage',
        target: COVERAGE_TARGET,
        isEnabled: true,
        measurementByScope: {
          xstocks: buildMetricMeasurement(
            xstocks.listedWithRangoPrice,
            xstocks.listed,
            COVERAGE_TARGET,
          ),
          bstocks: buildMetricMeasurement(
            bstocks.listedWithRangoPrice,
            bstocks.listed,
            COVERAGE_TARGET,
          ),
          combined: buildMetricMeasurement(
            combined.listedWithRangoPrice,
            combined.listed,
            COVERAGE_TARGET,
          ),
        },
      },
      { metricId: 'price-accuracy', title: 'Price Accuracy', isEnabled: false },
    ],
    onDisabledChainStockTokenCountByScope: {
      xstocks: xstocks.onDisabledChain,
      bstocks: bstocks.onDisabledChain,
      combined: combined.onDisabledChain,
    },
  };
}

function buildMetricMeasurement(
  numerator: number,
  denominator: number,
  target: number,
): MetricMeasurement {
  if (denominator === 0) {
    return { numerator, denominator, ratio: null, outcome: 'no-data' };
  }
  const ratio = numerator / denominator;

  return {
    numerator,
    denominator,
    ratio,
    outcome: ratio >= target ? 'met' : 'missed',
  };
}
