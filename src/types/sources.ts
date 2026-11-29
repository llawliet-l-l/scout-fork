import type { DATA_SOURCES, STOCK_ISSUERS } from 'src/constants/mod';

export type DataSource = (typeof DATA_SOURCES)[number];

export type StockIssuer = (typeof STOCK_ISSUERS)[number];
