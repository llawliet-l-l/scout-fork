import 'server-only';

import type { MessageMetadata } from '@vercel/queue';
import type { TestCaseQuote } from 'src/app/api/queues/quotes-token/_lib/types';
import type { QuotesTokenMessage } from 'src/services/quotesRuns/mod';
import type { QuoteSwap } from 'src/services/rango/mod';

import { CALL_GAP_MS } from 'src/app/api/queues/quotes-token/_lib/constants';
import { QUOTES_TOKEN_TOPIC } from 'src/constants/mod';
import { getDatabase, quoteResult } from 'src/services/database/mod';
import {
  buildErrorLogEntry,
  buildErrorLogPathname,
  storeErrorLogs,
} from 'src/services/errorLogs/mod';
import { tryFetchQuotes } from 'src/services/rango/mod';

export async function runQuotesToken(
  message: QuotesTokenMessage,
  _metadata: MessageMetadata,
): Promise<void> {
  const database = getDatabase();
  const quoteRequests: Promise<TestCaseQuote>[] = [];
  for (const [index, testCase] of message.testCases.entries()) {
    if (index > 0) {
      await wait(CALL_GAP_MS);
    }
    const swap: QuoteSwap = {
      from: {
        blockchain: testCase.sourceBlockchain,
        symbol: testCase.sourceSymbol,
        address: testCase.sourceAddress,
      },
      to: {
        blockchain: testCase.destinationBlockchain,
        symbol: testCase.destinationSymbol,
        address: testCase.destinationAddress,
      },
      amount: testCase.amount,
    };
    quoteRequests.push(
      tryFetchQuotes(swap).then((attempt) => ({ testCase, attempt })),
    );
  }
  const quotes = await Promise.all(quoteRequests);

  const errorLogEntries = quotes.flatMap(({ testCase, attempt }) => {
    if (attempt.outcome !== 'quote_error') {
      return [];
    }
    const errorLogEntry = buildErrorLogEntry(
      attempt.error,
      {
        endpoint: `/api/queues/${QUOTES_TOKEN_TOPIC}`,
        requestPayload: testCase,
      },
      attempt.fetchedAt,
    );
    console.error(
      'Quote Error',
      JSON.stringify({ testCase, error: errorLogEntry.error }),
    );
    return [errorLogEntry];
  });
  if (errorLogEntries.length > 0) {
    await storeErrorLogs(
      buildErrorLogPathname(
        QUOTES_TOKEN_TOPIC,
        message.scheduledAt,
        getQuotesTokenLogName(message),
      ),
      errorLogEntries,
    );
  }

  await database.insert(quoteResult).values(
    quotes.map(({ testCase, attempt }) => ({
      quotesRunId: message.quotesRunId,
      sourceBlockchain: testCase.sourceBlockchain,
      sourceAddress: testCase.sourceAddress,
      destinationBlockchain: testCase.destinationBlockchain,
      destinationAddress: testCase.destinationAddress,
      outcome: attempt.outcome,
      fetchedAt: attempt.fetchedAt,
      latencyMs: attempt.latencyMs,
      ...(attempt.outcome === 'route' ? attempt.cost : {}),
    })),
  );
}

export function getQuotesTokenLogName(message: QuotesTokenMessage): string {
  return `${message.quotesRunId}/${message.chunkIndex}`;
}

async function wait(delayMs: number): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, delayMs);
  });
}
