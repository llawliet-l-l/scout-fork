'use client';

import type { ReactNode } from 'react';

import { useQuery } from '@tanstack/react-query';
import { usePathname, useSearchParams } from 'next/navigation';

import {
  fetchRunStockTokensOrNull,
  getStockTokenPageView,
} from 'src/app/details/coverage/[runId]/_components/rawDataView/RawDataView.helpers';
import { StockTokenPageNav } from 'src/app/details/coverage/[runId]/_components/stockTokenPageNav/mod';
import { StockTokenTable } from 'src/app/details/coverage/[runId]/_components/stockTokenTable/mod';
import { RetryAlert } from 'src/components/feedback/retryAlert/mod';

export function RawDataView({ runId }: { runId: string }): ReactNode {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const stockTokensQuery = useQuery({
    queryKey: ['stock-tokens', runId],
    queryFn: async () => fetchRunStockTokensOrNull(runId),
  });
  const loadedRunStockTokensOrNull = stockTokensQuery.isSuccess
    ? stockTokensQuery.data
    : null;

  const view = getStockTokenPageView(
    pathname,
    searchParams,
    loadedRunStockTokensOrNull?.stockTokens ?? [],
  );
  const { filters } = view;
  if (stockTokensQuery.isPending) {
    return (
      <section className="flex flex-col gap-4">
        <p className="text-sm text-neutral-500">Loading Stock Tokens…</p>
      </section>
    );
  }
  if (stockTokensQuery.isError) {
    return (
      <section className="flex flex-col gap-4">
        <RetryAlert
          retryButtonId="raw-data-retry"
          message={stockTokensQuery.error.message}
          onRetry={async () => stockTokensQuery.refetch()}
        />
      </section>
    );
  }

  const runStockTokens = stockTokensQuery.data;
  if (!runStockTokens) {
    return (
      <p className="text-sm text-neutral-500">No coverage Run has this id</p>
    );
  }

  const { stockTokens } = runStockTokens;
  if (stockTokens.length === 0) {
    return (
      <section className="flex flex-col gap-4">
        <p className="text-sm text-neutral-500">
          This Run recorded no Stock Tokens
        </p>
      </section>
    );
  }
  const getPageHref = (targetPage: number): string =>
    view.getHref(filters, targetPage);
  const getPageNav = (label: string): ReactNode =>
    view.pageCount > 0 && (
      <StockTokenPageNav
        label={label}
        page={view.page}
        pageCount={view.pageCount}
        rangeLabel={view.rangeLabel}
        pageNavEntries={view.pageNavEntries}
        getPageHref={getPageHref}
      />
    );

  return (
    <section className="flex flex-col gap-4">
      <p className="text-sm text-neutral-600" aria-live="polite">
        {view.matchingCount} of {stockTokens.length} Stock Tokens match
      </p>
      {getPageNav('Pages of Stock Tokens, above the table')}
      <StockTokenTable stockTokens={view.stockTokensOnPage} />
      {getPageNav('Pages of Stock Tokens, below the table')}
    </section>
  );
}
