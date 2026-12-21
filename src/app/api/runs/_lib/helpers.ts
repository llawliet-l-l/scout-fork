import 'server-only';

import type { BenchmarkCategory } from 'src/constants/mod';
import type { RunsPage } from 'src/types/mod';

import { count, desc, eq } from 'drizzle-orm';

import { RUNS_PER_PAGE } from 'src/constants/mod';
import { getDatabase, run } from 'src/services/database/mod';

export async function findRunsPage(
  category: BenchmarkCategory,
  page: number,
): Promise<RunsPage> {
  const { runRows, totalRuns } = await findRunRowsPage(category, page);

  return {
    runs: runRows.map(({ runId, scheduledAt, executedAt }) => ({
      kind: 'coverage',
      runId,
      scheduledAt: scheduledAt.toISOString(),
      executedAt: executedAt.toISOString(),
    })),
    totalRuns,
  };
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
