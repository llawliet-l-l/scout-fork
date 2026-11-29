'use client';

import type { ReactNode } from 'react';
import type { StockTokenFilters } from 'src/app/details/coverage/[runId]/_lib/types';
import type { StockToken } from 'src/types/mod';

import { rowNumberFormat } from 'src/app/details/coverage/[runId]/_components/stockTokenDownloadButton/StockTokenDownloadButton.constants';
import {
  getStockTokenDownloadFileName,
  saveStockTokensFile,
} from 'src/app/details/coverage/[runId]/_components/stockTokenDownloadButton/StockTokenDownloadButton.helpers';

export function StockTokenDownloadButton({
  runId,
  filters,
  matchingStockTokens,
}: {
  runId: string;
  filters: StockTokenFilters;
  matchingStockTokens: StockToken[] | null;
}): ReactNode {
  const isDisabled = !matchingStockTokens || matchingStockTokens.length === 0;

  return (
    <button
      id="raw-data-download"
      type="button"
      disabled={isDisabled}
      onClick={() => {
        if (matchingStockTokens) {
          saveStockTokensFile(
            getStockTokenDownloadFileName(runId, filters),
            JSON.stringify(matchingStockTokens, null, 2),
          );
        }
      }}
      className="py-1 text-sm text-blue-700 hover:underline disabled:cursor-not-allowed disabled:text-neutral-400 disabled:no-underline">
      {matchingStockTokens === null
        ? 'Download as JSON'
        : `Download ${rowNumberFormat.format(matchingStockTokens.length)} as JSON`}
    </button>
  );
}
