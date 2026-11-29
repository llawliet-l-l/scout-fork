import type { ReactNode } from 'react';
import type { QuotesRun } from 'src/types/mod';

import { getTimeAgoText, getUtcTimeText } from 'src/app/_lib/helpers';

export function QuotesRunRow({
  run: { scheduledAt, executedAt },
  nowMs,
}: {
  run: QuotesRun;
  nowMs: number;
}): ReactNode {
  return (
    <li className="flex items-center gap-4 px-4 py-3 text-sm">
      <span
        title={`Executed ${getUtcTimeText(executedAt)}`}
        className="font-medium">
        {getUtcTimeText(scheduledAt)}
      </span>
      <span className="text-neutral-500">
        {getTimeAgoText(scheduledAt, nowMs)}
      </span>
    </li>
  );
}
