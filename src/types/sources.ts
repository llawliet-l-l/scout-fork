import type { STOCK_ISSUERS } from 'src/constants/mod';

export type StockIssuer = (typeof STOCK_ISSUERS)[number];
