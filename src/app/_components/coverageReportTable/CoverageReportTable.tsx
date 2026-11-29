import type { ReactNode } from 'react';
import type { CoverageReport, MetricMeasurement } from 'src/app/_lib/types';
import type { ReportScope } from 'src/types/mod';

import {
  getPercentText,
  getTargetText,
} from 'src/app/_components/coverageReportTable/CoverageReportTable.helpers';
import { SOURCE_TITLE_BY_SOURCE } from 'src/constants/mod';

const REPORT_SCOPES: Readonly<Record<ReportScope, string>> = {
  xstocks: SOURCE_TITLE_BY_SOURCE.xstocks,
  bstocks: SOURCE_TITLE_BY_SOURCE.bstocks,
  combined: 'Combined',
};

export function CoverageReportTable({
  report: { metrics, onDisabledChainStockTokenCountByScope },
}: {
  report: CoverageReport;
}): ReactNode {
  return (
    <table className="w-full border-collapse text-left text-sm">
      <thead>
        <tr className="border-b border-neutral-200 text-neutral-500">
          <th className="py-2 pr-4 font-medium">Metric</th>
          {(Object.keys(REPORT_SCOPES) as ReportScope[]).map((scope) => (
            <th key={scope} className="py-2 pr-4 font-medium">
              {REPORT_SCOPES[scope]}
            </th>
          ))}
          <th className="py-2 font-medium">Target</th>
        </tr>
      </thead>
      <tbody>
        {metrics.map((metric) => {
          if (!metric.isEnabled) {
            return (
              <tr
                key={metric.metricId}
                className="border-b border-neutral-100 text-neutral-300">
                <td className="py-2 pr-4">{metric.title}</td>
                <td
                  colSpan={Object.keys(REPORT_SCOPES).length}
                  className="py-2 pr-4">
                  Disabled
                </td>
                <td className="py-2" />
              </tr>
            );
          }
          const isListingCoverage = metric.metricId === 'listing-coverage';

          return (
            <tr key={metric.metricId} className="border-b border-neutral-100">
              <td className="py-2 pr-4 font-medium">{metric.title}</td>
              {(Object.keys(REPORT_SCOPES) as ReportScope[]).map((scope) => (
                <td key={scope} className="py-2 pr-4 align-top">
                  <MetricMeasurementCell
                    measurement={metric.measurementByScope[scope]}
                  />
                  {isListingCoverage && (
                    <div className="text-xs text-neutral-500">
                      {onDisabledChainStockTokenCountByScope[scope]} on disabled
                      chains
                    </div>
                  )}
                </td>
              ))}
              <td className="py-2 align-top">{getTargetText(metric.target)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function MetricMeasurementCell({
  measurement: { numerator, denominator, ratio, outcome },
}: {
  measurement: MetricMeasurement;
}): ReactNode {
  if (ratio === null) {
    return <span className="text-neutral-400">No data</span>;
  }

  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <span className="font-medium">{getPercentText(ratio)}</span>
      <span className="text-neutral-500">
        {numerator} / {denominator}
      </span>
      <span
        className={
          outcome === 'met'
            ? 'rounded bg-green-50 px-1.5 text-xs text-green-800'
            : 'rounded bg-red-50 px-1.5 text-xs text-red-800'
        }>
        {outcome === 'met' ? 'Met' : 'Missed'}
      </span>
    </div>
  );
}
