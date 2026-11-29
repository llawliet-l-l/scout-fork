import type { StockTokenCounts } from 'src/types/mod';

import { describe, expect, test } from 'vitest';

import { buildCoverageReport } from 'src/app/_components/coverageRunRow/CoverageRunRow.helpers';

const NO_COUNTS: StockTokenCounts = {
  listedOnEnabledChain: 0,
  onEnabledOrUnsupportedChain: 0,
  onDisabledChain: 0,
  listedWithRangoPrice: 0,
  listed: 0,
  listedWithAllMetadata: 0,
};
const NO_DATA = {
  numerator: 0,
  denominator: 0,
  ratio: null,
  outcome: 'no-data',
};

describe('the Coverage Report', () => {
  test('measures each Metric per scope and carries the Disabled Chain counts', () => {
    const report = buildCoverageReport({
      xstocks: {
        listedOnEnabledChain: 9,
        onEnabledOrUnsupportedChain: 10,
        onDisabledChain: 2,
        listedWithRangoPrice: 8,
        listed: 9,
        listedWithAllMetadata: 9,
      },
      bstocks: {
        listedOnEnabledChain: 3,
        onEnabledOrUnsupportedChain: 3,
        onDisabledChain: 0,
        listedWithRangoPrice: 3,
        listed: 3,
        listedWithAllMetadata: 2,
      },
      combined: {
        listedOnEnabledChain: 12,
        onEnabledOrUnsupportedChain: 13,
        onDisabledChain: 2,
        listedWithRangoPrice: 11,
        listed: 12,
        listedWithAllMetadata: 11,
      },
    });

    expect(report).toMatchObject({
      metrics: [
        {
          metricId: 'listing-coverage',
          title: 'Listing Coverage',
          target: 0.95,
          isEnabled: true,
          measurementByScope: {
            xstocks: { numerator: 9, denominator: 10, outcome: 'missed' },
            bstocks: { numerator: 3, denominator: 3, outcome: 'met' },
            combined: { numerator: 12, denominator: 13, outcome: 'missed' },
          },
        },
        {
          metricId: 'metadata-coverage',
          title: 'Metadata Coverage',
          target: 1,
          isEnabled: true,
          measurementByScope: {
            xstocks: { numerator: 9, denominator: 9, outcome: 'met' },
            bstocks: { numerator: 2, denominator: 3, outcome: 'missed' },
            combined: { numerator: 11, denominator: 12, outcome: 'missed' },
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
          target: 0.95,
          isEnabled: true,
          measurementByScope: {
            xstocks: { numerator: 8, denominator: 9, outcome: 'missed' },
            bstocks: { numerator: 3, denominator: 3, outcome: 'met' },
            combined: { numerator: 11, denominator: 12, outcome: 'missed' },
          },
        },
        {
          metricId: 'price-accuracy',
          title: 'Price Accuracy',
          isEnabled: false,
        },
      ],
      onDisabledChainStockTokenCountByScope: {
        xstocks: 2,
        bstocks: 0,
        combined: 2,
      },
    });
  });

  test('meets a Target of 95% with a ratio of exactly 95%', () => {
    const report = buildCoverageReport({
      xstocks: {
        ...NO_COUNTS,
        listedOnEnabledChain: 19,
        onEnabledOrUnsupportedChain: 20,
      },
      bstocks: NO_COUNTS,
      combined: NO_COUNTS,
    });

    expect(report.metrics[0]).toMatchObject({
      metricId: 'listing-coverage',
      measurementByScope: {
        xstocks: {
          numerator: 19,
          denominator: 20,
          ratio: 0.95,
          outcome: 'met',
        },
      },
    });
  });

  test('misses a Target of 95% with a ratio of 94.96%', () => {
    const report = buildCoverageReport({
      xstocks: NO_COUNTS,
      bstocks: { ...NO_COUNTS, listedWithRangoPrice: 1187, listed: 1250 },
      combined: NO_COUNTS,
    });

    expect(
      report.metrics.find(({ metricId }) => metricId === 'price-coverage'),
    ).toMatchObject({
      metricId: 'price-coverage',
      measurementByScope: {
        bstocks: {
          numerator: 1187,
          denominator: 1250,
          ratio: 0.9496,
          outcome: 'missed',
        },
      },
    });
  });

  test('gives no data for a Metric with a zero denominator', () => {
    const report = buildCoverageReport({
      xstocks: NO_COUNTS,
      bstocks: NO_COUNTS,
      combined: NO_COUNTS,
    });

    expect(report.metrics).toMatchObject([
      {
        measurementByScope: {
          xstocks: NO_DATA,
          bstocks: NO_DATA,
          combined: NO_DATA,
        },
      },
      {
        metricId: 'metadata-coverage',
        measurementByScope: {
          xstocks: NO_DATA,
          bstocks: NO_DATA,
          combined: NO_DATA,
        },
      },
      { isEnabled: false },
      {
        measurementByScope: {
          xstocks: NO_DATA,
          bstocks: NO_DATA,
          combined: NO_DATA,
        },
      },
      { isEnabled: false },
    ]);
  });

  test('meets Metadata Coverage only when every Listed Stock Token has all Rango metadata', () => {
    const report = buildCoverageReport({
      xstocks: { ...NO_COUNTS, listedWithAllMetadata: 1250, listed: 1250 },
      bstocks: { ...NO_COUNTS, listedWithAllMetadata: 1249, listed: 1250 },
      combined: { ...NO_COUNTS, listedWithAllMetadata: 2499, listed: 2500 },
    });

    expect(report.metrics[1]).toMatchObject({
      metricId: 'metadata-coverage',
      target: 1,
      measurementByScope: {
        xstocks: { ratio: 1, outcome: 'met' },
        bstocks: { ratio: 0.9992, outcome: 'missed' },
        combined: { ratio: 0.9996, outcome: 'missed' },
      },
    });
  });
});
