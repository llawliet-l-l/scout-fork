import type { QuotesTokenMessage } from 'src/services/quotesRuns/mod';

import { handleCallback } from '@vercel/queue';

import {
  getQuotesTokenLogName,
  runQuotesToken,
} from 'src/app/api/queues/quotes-token/_lib/helpers';
import { QUOTES_TOKEN_TOPIC } from 'src/constants/mod';
import { buildErrorLoggedHandler } from 'src/services/errorLogs/mod';

export const POST = handleCallback<QuotesTokenMessage>(
  buildErrorLoggedHandler(
    { topic: QUOTES_TOKEN_TOPIC, getLogName: getQuotesTokenLogName },
    runQuotesToken,
  ),
);
