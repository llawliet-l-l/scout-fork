'use client';

import type { ReactNode } from 'react';

import { useQuery } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import {
  fetchRunStockTokensOrNull,
  getStockTokenPageView,
} from 'src/app/details/coverage/[runId]/_components/rawDataView/RawDataView.helpers';
import { StockTokenDownloadButton } from 'src/app/details/coverage/[runId]/_components/stockTokenDownloadButton/mod';
import { StockTokenFilterBar } from 'src/app/details/coverage/[runId]/_components/stockTokenFilterBar/mod';
import { StockTokenPageNav } from 'src/app/details/coverage/[runId]/_components/stockTokenPageNav/mod';
import { StockTokenTable } from 'src/app/details/coverage/[runId]/_components/stockTokenTable/mod';
import { RetryAlert } from 'src/components/feedback/retryAlert/mod';
import { FIRST_PAGE } from 'src/constants/mod';

export function RawDataView({ runId }: { runId: string }): ReactNode {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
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
  const disabledDownloadButton = (
    <StockTokenDownloadButton
      runId={runId}
      filters={filters}
      matchingStockTokens={null}
    />
  );
  if (stockTokensQuery.isPending) {
    return (
      <section className="flex flex-col gap-4">
        {disabledDownloadButton}
        <p className="text-sm text-neutral-500">Loading Stock Tokens…</p>
      </section>
    );
  }
  if (stockTokensQuery.isError) {
    return (
      <section className="flex flex-col gap-4">
        {disabledDownloadButton}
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
        <StockTokenDownloadButton
          runId={runId}
          filters={filters}
          matchingStockTokens={stockTokens}
        />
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
      <StockTokenFilterBar
        filters={filters}
        chainNames={view.chainNames}
        downloadButton={
          <StockTokenDownloadButton
            runId={runId}
            filters={filters}
            matchingStockTokens={view.matchingStockTokens}
          />
        }
        onFilterChange={(filter, value) => {
          router.replace(
            view.getHref({ ...filters, [filter]: value }, FIRST_PAGE),
            { scroll: false },
          );
        }}
      />
      <p className="text-sm text-neutral-600" aria-live="polite">
        {view.matchingCount} of {stockTokens.length} Stock Tokens match
      </p>
      {getPageNav('Pages of Stock Tokens, above the table')}
      <StockTokenTable stockTokens={view.stockTokensOnPage} />
      {getPageNav('Pages of Stock Tokens, below the table')}
    </section>
  );
}
