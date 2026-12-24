import 'server-only';

import type { AnyColumn, SQL } from 'drizzle-orm';
import type { StockTokenCountRow } from 'src/app/api/runs/_lib/types';
import type { BenchmarkCategory } from 'src/constants/mod';
import type { ReportScope, RunsPage, StockTokenCounts } from 'src/types/mod';

import { count, desc, eq, inArray, sql } from 'drizzle-orm';

import { NO_STOCK_TOKEN_COUNTS } from 'src/app/api/runs/_lib/constants';
import { RUNS_PER_PAGE } from 'src/constants/mod';
import { getDatabase, run, stockCoverage } from 'src/services/database/mod';

export async function findRunsPage(
  category: BenchmarkCategory,
  page: number,
): Promise<RunsPage> {
  switch (category.scheduleKind) {
    case 'coverage': {
      const { runRows, totalRuns } = await findRunRowsPage(category, page);
      const stockTokenCountsByRunId = await findStockTokenCountsByRunId(
        runRows.map(({ runId }) => runId),
      );

      return {
        runs: runRows.map(({ runId, scheduledAt, executedAt }) => {
          const stockTokenCountsByScope = stockTokenCountsByRunId[runId];
          if (!stockTokenCountsByScope) {
            throw new Error(
              'A coverage Run on the page has no Stock Token counts',
            );
          }

          return {
            kind: 'coverage',
            runId,
            scheduledAt: scheduledAt.toISOString(),
            executedAt: executedAt.toISOString(),
            stockTokenCountsByScope,
          };
        }),
        totalRuns,
      };
    }
    case 'quotes': {
      const { runRows, totalRuns } = await findRunRowsPage(category, page);

      return {
        runs: runRows.map(({ runId, scheduledAt, executedAt }) => ({
          kind: 'quotes',
          runId,
          scheduledAt: scheduledAt.toISOString(),
          executedAt: executedAt.toISOString(),
        })),
        totalRuns,
      };
    }
  }
}

async function findRunRowsPage(
  category: BenchmarkCategory,
  page: number,
): Promise<{
  runRows: Array<
    Pick<typeof run.$inferSelect, 'scheduledAt' | 'executedAt'> & {
      runId: string;
    }
  >;
  totalRuns: number;
}> {
  const database = getDatabase();
  const isCategoryRun = eq(run.kind, category.scheduleKind);
  const [runRows, [countRow]] = await database.batch([
    database
      .select({
        runId: run.id,
        scheduledAt: run.scheduledAt,
        executedAt: run.executedAt,
      })
      .from(run)
      .where(isCategoryRun)
      .orderBy(desc(run.scheduledAt))
      .limit(RUNS_PER_PAGE)
      .offset((page - 1) * RUNS_PER_PAGE),
    database.select({ totalRuns: count() }).from(run).where(isCategoryRun),
  ]);
  if (!countRow) {
    throw new Error('The Run count query returned no row');
  }

  return { runRows, totalRuns: countRow.totalRuns };
}

export async function findStockTokenCountsByRunId(
  runIds: ReadonlyArray<string>,
): Promise<
  Readonly<Record<string, Readonly<Record<ReportScope, StockTokenCounts>>>>
> {
  const isListed = sql`${stockCoverage.isListed}`;
  const isOnEnabledChain = sql`${stockCoverage.chainStatus} = 'enabled'`;
  const isOnDisabledChain = sql`${stockCoverage.chainStatus} = 'disabled'`;
  const hasAllRangoMetadata = sql`${hasNonBlankText(stockCoverage.rangoSymbol)} and ${stockCoverage.rangoDecimals} is not null and ${hasNonBlankText(stockCoverage.rangoLogo)}`;
  const countRows: ReadonlyArray<StockTokenCountRow> = await getDatabase()
    .select({
      runId: stockCoverage.coverageRunId,
      stockIssuer: stockCoverage.stockIssuer,
      counts: {
        listedOnEnabledChain: buildFilteredCount(
          sql`${isListed} and ${isOnEnabledChain}`,
        ),
        onEnabledOrUnsupportedChain: buildFilteredCount(
          sql`not (${isOnDisabledChain})`,
        ),
        onDisabledChain: buildFilteredCount(isOnDisabledChain),
        listedWithRangoPrice: buildFilteredCount(
          sql`${isListed} and ${stockCoverage.rangoPrice} is not null`,
        ),
        listed: buildFilteredCount(isListed),
        listedWithAllMetadata: buildFilteredCount(
          sql`${isListed} and ${hasAllRangoMetadata}`,
        ),
      },
    })
    .from(stockCoverage)
    .where(inArray(stockCoverage.coverageRunId, runIds))
    .groupBy(
      sql`grouping sets ((${stockCoverage.coverageRunId}, ${stockCoverage.stockIssuer}), (${stockCoverage.coverageRunId}))`,
    );

  return Object.fromEntries(
    runIds.map((runId) => [
      runId,
      {
        xstocks:
          countRows.find(
            (countRow) =>
              countRow.runId === runId && countRow.stockIssuer === 'xstocks',
          )?.counts ?? NO_STOCK_TOKEN_COUNTS,
        bstocks:
          countRows.find(
            (countRow) =>
              countRow.runId === runId && countRow.stockIssuer === 'bstocks',
          )?.counts ?? NO_STOCK_TOKEN_COUNTS,
        combined:
          countRows.find(
            (countRow) =>
              countRow.runId === runId && countRow.stockIssuer === null,
          )?.counts ?? NO_STOCK_TOKEN_COUNTS,
      },
    ]),
  );
}

function hasNonBlankText(column: AnyColumn): SQL {
  return sql`${column} ~ '[^[:space:]]'`;
}

function buildFilteredCount(condition: SQL): SQL<number> {
  return sql<number>`count(*) filter (where ${condition})`.mapWith(Number);
}
