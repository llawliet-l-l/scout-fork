import { describe, expect, test } from 'vitest';

import { getStockTokenDownloadFileName } from 'src/app/details/coverage/[runId]/_components/stockTokenDownloadButton/StockTokenDownloadButton.helpers';
import { getStockTokenFilters } from 'src/app/details/coverage/[runId]/_lib/helpers';

const RUN_ID = 'run-1';

function getFileName(query: string): string {
  return getStockTokenDownloadFileName(
    RUN_ID,
    getStockTokenFilters(new URLSearchParams(query)),
  );
}

describe('the raw-data download file name', () => {
  test('names the Run when no filter is on', () => {
    expect(getFileName('')).toBe('stock-tokens-run-1.json');
  });

  test('says it is filtered when a filter is on', () => {
    expect(getFileName('issuer=xstocks')).toBe(
      'stock-tokens-run-1-filtered.json',
    );
  });

  test('says it is filtered when the metadata filter is on', () => {
    expect(getFileName('metadata=missing')).toBe(
      'stock-tokens-run-1-filtered.json',
    );
  });

  test('says it is filtered when there is a search', () => {
    expect(getFileName('search=aapl')).toBe('stock-tokens-run-1-filtered.json');
  });

  test('does not count the page as a filter', () => {
    expect(getFileName('page=3')).toBe('stock-tokens-run-1.json');
  });

  test('does not count a blank search as a filter', () => {
    expect(getFileName('search=%20%20')).toBe('stock-tokens-run-1.json');
  });
});
