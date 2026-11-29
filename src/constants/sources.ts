import type { DataSource } from 'src/types/mod';

export const RANGO_SOURCE = 'rango' as const;
export const XSTOCKS_SOURCE = 'xstocks' as const;
export const BSTOCKS_SOURCE = 'bstocks' as const;

export const DATA_SOURCES = [
  RANGO_SOURCE,
  XSTOCKS_SOURCE,
  BSTOCKS_SOURCE,
] as const;

export const STOCK_ISSUERS = [XSTOCKS_SOURCE, BSTOCKS_SOURCE] as const;

export const SOURCE_TITLE_BY_SOURCE: Readonly<Record<DataSource, string>> = {
  rango: 'Rango',
  xstocks: 'xStocks',
  bstocks: 'bStocks',
};
