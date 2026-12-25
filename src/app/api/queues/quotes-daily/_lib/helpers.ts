import 'server-only';

import type { MessageMetadata } from '@vercel/queue';
import type { ScheduleQueueMessage } from '@vercel/schedules';
import type { PlannedCoverageRun } from 'src/app/api/queues/quotes-daily/_lib/types';
import type {
  ListedStockToken,
  QuotesTokenMessage,
  SourceToken,
  TestCase,
  TestCasePlan,
} from 'src/services/quotesRuns/mod';

import { sendBatch } from '@vercel/queue';
import { and, desc, eq, sql } from 'drizzle-orm';

import {
  MESSAGES_PER_SEND,
  STALE_COVERAGE_AGE_MS,
} from 'src/app/api/queues/quotes-daily/_lib/constants';
import { QUOTE_CONFIG, QUOTES_TOKEN_TOPIC } from 'src/constants/mod';
import { splitIntoChunks } from 'src/helpers/mod';
import {
  getDatabase,
  quotesRun,
  run,
  sourceToken,
  stockCoverage,
} from 'src/services/database/mod';
import { buildTestCases } from 'src/services/quotesRuns/mod';

/*
 * Plans the whole Run up front: each `quotes-token` message already carries
 * its Rango symbols and Test Amounts, so a Delivery never reads planning data
 * back.
 */
export async function startQuotesRun(
  message: ScheduleQueueMessage,
  _metadata: MessageMetadata,
): Promise<void> {
  const database = getDatabase();
  const scheduledAt = new Date(message.scheduledAt);
  const coverageRun = await findLatestCoverageRunOrNull();
  if (coverageRun === null) {
    throw new Error('A quotes Run needs a coverage Run to plan from');
  }

  const executedAt = new Date();
  const { testCases, unpricedNativeCoins } = await planTestCases(
    coverageRun.id,
  );
  if (unpricedNativeCoins.length > 0) {
    console.warn('Skipped Test Cases from Native Coins with no Rango Price', {
      quotesRunId: message.executionId,
      coverageRunId: coverageRun.id,
      nativeCoins: unpricedNativeCoins,
    });
  }
  if (
    scheduledAt.getTime() - coverageRun.scheduledAt.getTime() >
    STALE_COVERAGE_AGE_MS
  ) {
    console.warn('Planned a quotes Run from stale coverage', {
      quotesRunId: message.executionId,
      coverageRunId: coverageRun.id,
      coverageScheduledAt: coverageRun.scheduledAt.toISOString(),
      quoteScheduledAt: scheduledAt.toISOString(),
    });
  }

  const messages = splitIntoChunks(
    testCases,
    QUOTE_CONFIG.testCasesPerMessage,
  ).map((chunk, chunkIndex): QuotesTokenMessage => ({
    quotesRunId: message.executionId,
    scheduledAt: scheduledAt.toISOString(),
    chunkIndex,
    testCases: chunk,
  }));

  // The run row goes first, since quotes_run references it.
  await database.batch([
    database.insert(run).values({
      id: message.executionId,
      kind: 'quotes',
      scheduledAt,
      executedAt,
    }),
    database.insert(quotesRun).values({
      id: message.executionId,
      coverageRunId: coverageRun.id,
      testCaseCount: testCases.length,
    }),
  ]);

  await tryPostQuotesTokenMessages(messages);
}

async function tryPostQuotesTokenMessages(
  messages: QuotesTokenMessage[],
): Promise<void> {
  for (const sendMessages of splitIntoChunks(messages, MESSAGES_PER_SEND)) {
    const sendOutcomes = await sendBatch(
      QUOTES_TOKEN_TOPIC,
      sendMessages.map((payload) => ({ payload })),
    );
    const failedCount = sendOutcomes.filter(
      ({ status }) => status === 'failed',
    ).length;
    if (failedCount > 0) {
      throw new Error(
        `${failedCount} of ${sendMessages.length} ${QUOTES_TOKEN_TOPIC} messages failed to send`,
      );
    }
  }
}

async function findLatestCoverageRunOrNull(): Promise<PlannedCoverageRun | null> {
  const [coverageRun] = await getDatabase()
    .select({
      id: run.id,
      scheduledAt: run.scheduledAt,
    })
    .from(run)
    .where(eq(run.kind, 'coverage'))
    .orderBy(desc(run.scheduledAt))
    .limit(1);

  return coverageRun ?? null;
}

async function planTestCases(coverageRunId: string): Promise<TestCasePlan> {
  const database = getDatabase();
  const listedTokens: ListedStockToken[] = await database
    .select({
      blockchain: sql<string>`${stockCoverage.blockchain}`,
      address: sql<string>`${stockCoverage.listedTokenAddress}`,
      rangoSymbol: sql<string>`${stockCoverage.rangoSymbol}`,
    })
    .from(stockCoverage)
    .where(
      and(
        eq(stockCoverage.coverageRunId, coverageRunId),
        eq(stockCoverage.isListed, true),
        eq(stockCoverage.chainStatus, 'enabled'),
      ),
    );
  const sourceTokenRows = await database
    .select({
      blockchain: sourceToken.blockchain,
      address: sourceToken.address,
      symbol: sourceToken.symbol,
      decimals: sourceToken.decimals,
      rangoPrice: sourceToken.rangoPrice,
    })
    .from(sourceToken);
  const sourceTokensByChain = new Map<string, SourceToken[]>();
  for (const { blockchain, ...token } of sourceTokenRows) {
    sourceTokensByChain.set(blockchain, [
      ...(sourceTokensByChain.get(blockchain) ?? []),
      token,
    ]);
  }

  const testCases: TestCase[] = [];
  const skippedCountsByChain = new Map<string, number>();
  for (const token of listedTokens) {
    const sourceBlockchains = [
      token.blockchain,
      ...QUOTE_CONFIG.topBlockchains.filter(
        (topBlockchain) => topBlockchain !== token.blockchain,
      ),
    ];
    for (const sourceBlockchain of sourceBlockchains) {
      const plan = buildTestCases(
        token,
        sourceBlockchain,
        sourceTokensByChain.get(sourceBlockchain) ?? [],
      );
      testCases.push(...plan.testCases);
      if (plan.skippedCount > 0) {
        skippedCountsByChain.set(
          sourceBlockchain,
          (skippedCountsByChain.get(sourceBlockchain) ?? 0) + plan.skippedCount,
        );
      }
    }
  }

  return {
    testCases,
    unpricedNativeCoins: Array.from(
      skippedCountsByChain,
      ([blockchain, skippedCount]) => ({ blockchain, skippedCount }),
    ),
  };
}
