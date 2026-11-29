import type { ReactNode } from 'react';
import type { CoverageRun } from 'src/types/mod';

import Link from 'next/link';

import { getTimeAgoText, getUtcTimeText } from 'src/app/_lib/helpers';

export function CoverageRunRow({
  run: { runId, scheduledAt, executedAt },
  isExpanded,
  onToggle,
  nowMs,
}: {
  run: CoverageRun;
  isExpanded: boolean;
  onToggle: () => void;
  nowMs: number;
}): ReactNode {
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
        </button>
        <Link
          href={`/details/coverage/${encodeURIComponent(runId)}`}
          className="text-neutral-600 underline hover:text-neutral-900">
          Raw data
        </Link>
      </div>
    </li>
  );
}
