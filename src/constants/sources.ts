export const RANGO_SOURCE = 'rango' as const;
export const XSTOCKS_SOURCE = 'xstocks' as const;
export const BSTOCKS_SOURCE = 'bstocks' as const;

export const DATA_SOURCES = [
  RANGO_SOURCE,
  XSTOCKS_SOURCE,
  BSTOCKS_SOURCE,
] as const;

export const STOCK_ISSUERS = [XSTOCKS_SOURCE, BSTOCKS_SOURCE] as const;
