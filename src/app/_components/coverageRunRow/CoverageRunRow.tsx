import type { ReactNode } from 'react';
import type { CoverageRun } from 'src/types/mod';

import Link from 'next/link';

import { CoverageReportTable } from 'src/app/_components/coverageReportTable/mod';
import { buildCoverageReport } from 'src/app/_components/coverageRunRow/CoverageRunRow.helpers';
import { getTimeAgoText, getUtcTimeText } from 'src/app/_lib/helpers';

export function CoverageRunRow({
  run: { runId, scheduledAt, executedAt, stockTokenCountsByScope },
  isExpanded,
  onToggle,
  nowMs,
}: {
  run: CoverageRun;
  isExpanded: boolean;
  onToggle: () => void;
  nowMs: number;
}): ReactNode {
  const report = buildCoverageReport(stockTokenCountsByScope);
  const enabledMetrics = report.metrics.filter((metric) => metric.isEnabled);
  const metMetricCount = enabledMetrics.filter(
    (metric) => metric.measurementByScope.combined.outcome === 'met',
  ).length;

  return (
    <li className="text-sm">
      <div className="flex items-center gap-4 pr-4 hover:bg-neutral-50">
        <button
          id={`run-row-toggle-${runId}`}
          type="button"
          aria-expanded={isExpanded}
          onClick={onToggle}
          className="flex flex-1 cursor-pointer items-center gap-4 py-3 pl-4 text-left">
          <span aria-hidden="true" className="w-3 text-neutral-400">
            {isExpanded ? '▾' : '▸'}
          </span>
          <span
            title={`Executed ${getUtcTimeText(executedAt)}`}
            className="font-medium">
            {getUtcTimeText(scheduledAt)}
          </span>
          <span className="text-neutral-500">
            {getTimeAgoText(scheduledAt, nowMs)}
          </span>
          <span
            className={
              metMetricCount === enabledMetrics.length
                ? 'ml-auto rounded bg-green-50 px-2 py-0.5 text-green-800'
                : 'ml-auto rounded bg-red-50 px-2 py-0.5 text-red-800'
            }>
            {metMetricCount}/{enabledMetrics.length} met
          </span>
        </button>
        <Link
          href={`/details/coverage/${encodeURIComponent(runId)}`}
          className="text-neutral-600 underline hover:text-neutral-900">
          Raw data
        </Link>
      </div>
      {isExpanded && (
        <div className="px-4 pb-4">
          <CoverageReportTable report={report} />
        </div>
      )}
    </li>
  );
}
