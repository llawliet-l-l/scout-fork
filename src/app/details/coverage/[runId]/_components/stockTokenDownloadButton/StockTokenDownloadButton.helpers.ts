import type { StockTokenFilters } from 'src/app/details/coverage/[runId]/_lib/types';

export function getStockTokenDownloadFileName(
  runId: string,
  filters: StockTokenFilters,
): string {
  const { search, ...choiceFilters } = filters;
  const isFiltered =
    search.trim() !== '' ||
    Object.values(choiceFilters).some((value) => value !== null);

  return isFiltered
    ? `stock-tokens-${runId}-filtered.json`
    : `stock-tokens-${runId}.json`;
}

export function saveStockTokensFile(
  fileName: string,
  fileContent: string,
): void {
  const fileUrl = URL.createObjectURL(
    new Blob([fileContent], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = fileUrl;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(fileUrl), 0);
}
