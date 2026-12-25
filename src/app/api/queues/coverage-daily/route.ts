import type { ScheduleQueueMessage } from '@vercel/schedules';

import { handleCallback } from '@vercel/queue';

import { recordCoverageRun } from 'src/app/api/queues/coverage-daily/_lib/helpers';
import { COVERAGE_DAILY_TOPIC } from 'src/constants/mod';
import { buildErrorLoggedHandler } from 'src/services/errorLogs/mod';

export const POST = handleCallback<ScheduleQueueMessage>(
  buildErrorLoggedHandler(
    {
      topic: COVERAGE_DAILY_TOPIC,
      getLogName: ({ executionId }) => executionId,
    },
    recordCoverageRun,
  ),
);
