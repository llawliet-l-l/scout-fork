'use client';

import type { ReactNode } from 'react';
import type { BenchmarkCategory } from 'src/constants/mod';
import type { RunsPage } from 'src/types/mod';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';

import { CoverageRunRow } from 'src/app/_components/coverageRunRow/mod';
import { QuotesRunRow } from 'src/app/_components/quotesRunRow/mod';
import { fetchRunsPage } from 'src/app/_components/runList/RunList.helpers';
import { RetryAlert } from 'src/components/feedback/retryAlert/mod';
import { FIRST_PAGE, RUNS_PER_PAGE } from 'src/constants/mod';
import { getRunDashboardPageHref } from 'src/helpers/mod';

export function RunList({
  category,
  page,
}: {
  category: BenchmarkCategory;
  page: number;
}): ReactNode {
  const runsQuery = useQuery({
    queryKey: ['runs', category.id, page],
    queryFn: async () => fetchRunsPage(category, page),
    placeholderData: (previousRunsPage, previousRunsQuery) =>
      previousRunsQuery?.queryKey[1] === category.id
        ? previousRunsPage
        : undefined,
  });

  if (runsQuery.isPending) {
    return <p className="text-sm text-neutral-500">Loading Runs…</p>;
  }
  if (runsQuery.isError) {
    return (
      <RetryAlert
        retryButtonId="run-list-retry"
        message={runsQuery.error.message}
        onRetry={async () => runsQuery.refetch()}
      />
    );
  }

  const { runs, totalRuns } = runsQuery.data;
  if (totalRuns === 0) {
    return <p className="text-sm text-neutral-500">No Runs yet</p>;
  }
  const nowMs = Date.now();
  const pageCount = Math.ceil(totalRuns / RUNS_PER_PAGE);

  return (
    <section className="flex flex-col gap-4">
      <RunRows
        key={`${category.id}-${page}`}
        runs={runs}
        page={page}
        nowMs={nowMs}
      />
      {runs.length === 0 && (
        <p className="text-sm text-neutral-500">No Runs on this page.</p>
      )}
      <nav aria-label="Pages of Runs">
        <ul className="flex flex-wrap gap-1">
          {Array.from({ length: pageCount }, (_, index) => index + 1).map(
            (pageNumber) => (
              <li key={pageNumber}>
                <Link
                  href={getRunDashboardPageHref(category.id, pageNumber)}
                  aria-current={pageNumber === page ? 'page' : undefined}
                  className={
                    pageNumber === page
                      ? 'block rounded bg-neutral-900 px-3 py-1 text-sm text-white'
                      : 'block rounded px-3 py-1 text-sm text-neutral-600 hover:bg-neutral-100'
                  }>
                  {pageNumber}
                </Link>
              </li>
            ),
          )}
        </ul>
      </nav>
    </section>
  );
}

function RunRows({
  runs,
  page,
  nowMs,
}: {
  runs: RunsPage['runs'];
  page: number;
  nowMs: number;
}): ReactNode {
  const [chosenExpandedRunIdOrNull, setChosenExpandedRunIdOrNull] = useState<
    string | null | undefined
  >(undefined);
  const runIdToExpandOrNull =
    chosenExpandedRunIdOrNull === undefined
      ? page === FIRST_PAGE
        ? (runs[0]?.runId ?? null)
        : null
      : chosenExpandedRunIdOrNull;

  return (
    <ul className="divide-y divide-neutral-200 rounded border border-neutral-200">
      {runs.map((run) => {
        switch (run.kind) {
          case 'coverage': {
            const isExpanded = run.runId === runIdToExpandOrNull;

            return (
              <CoverageRunRow
                key={run.runId}
                run={run}
                isExpanded={isExpanded}
                onToggle={() => {
                  setChosenExpandedRunIdOrNull(isExpanded ? null : run.runId);
                }}
                nowMs={nowMs}
              />
            );
          }
          case 'quotes':
            return <QuotesRunRow key={run.runId} run={run} nowMs={nowMs} />;
        }
      })}
    </ul>
  );
}
