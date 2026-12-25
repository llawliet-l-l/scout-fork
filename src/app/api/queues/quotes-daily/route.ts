import type { ScheduleQueueMessage } from '@vercel/schedules';

import { handleCallback } from '@vercel/queue';

import { startQuotesRun } from 'src/app/api/queues/quotes-daily/_lib/helpers';
import { QUOTES_DAILY_TOPIC } from 'src/constants/mod';
import { buildErrorLoggedHandler } from 'src/services/errorLogs/mod';

export const POST = handleCallback<ScheduleQueueMessage>(
  buildErrorLoggedHandler(
    {
      topic: QUOTES_DAILY_TOPIC,
      getLogName: ({ executionId }) => executionId,
    },
    startQuotesRun,
  ),
);
