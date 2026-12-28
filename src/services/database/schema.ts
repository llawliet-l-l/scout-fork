import {
  boolean,
  doublePrecision,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';

import { CHAIN_STATUSES, DATA_SOURCES, RUN_KINDS } from 'src/constants/mod';

export const dataSource = pgEnum('data_source', DATA_SOURCES);

export const runKind = pgEnum('run_kind', RUN_KINDS);

export const stockIssuer = pgEnum('stock_issuer', ['xstocks', 'bstocks']);

export const chainStatus = pgEnum('chain_status', CHAIN_STATUSES);

export const quoteOutcome = pgEnum('quote_outcome', [
  'route',
  'no_route',
  'quote_error',
]);

export const run = pgTable(
  'run',
  {
    id: text('id').primaryKey(),
    kind: runKind('kind').notNull(),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
    executedAt: timestamp('executed_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    unique('run_kind_scheduled_at').on(table.kind, table.scheduledAt),
  ],
);

export const quotesRun = pgTable('quotes_run', {
  id: text('id')
    .primaryKey()
    .references(() => run.id),
  coverageRunId: text('coverage_run_id')
    .notNull()
    .references(() => run.id),
  testCaseCount: integer('test_case_count').notNull(),
});

export const sourceToken = pgTable(
  'source_token',
  {
    blockchain: text('blockchain').notNull(),
    address: text('address'),
    symbol: text('symbol').notNull(),
    decimals: integer('decimals').notNull(),
    rangoPrice: doublePrecision('rango_price'),
    source: dataSource('source').notNull(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    unique('source_token_blockchain_address')
      .on(table.blockchain, table.address)
      .nullsNotDistinct(),
  ],
);

export const stockCoverage = pgTable(
  'stock_coverage',
  {
    coverageRunId: text('coverage_run_id')
      .notNull()
      .references(() => run.id),
    stockIssuer: stockIssuer('stock_issuer').notNull(),
    assetId: text('asset_id').notNull(),
    issuerSymbol: text('issuer_symbol').notNull(),
    issuerNetwork: text('issuer_network').notNull(),
    blockchain: text('blockchain'),
    address: text('address').notNull(),
    isListed: boolean('is_listed').notNull(),
    chainStatus: chainStatus('chain_status').notNull(),
    rangoPrice: doublePrecision('rango_price'),
    listedTokenAddress: text('listed_token_address'),
    rangoSymbol: text('rango_symbol'),
    rangoDecimals: integer('rango_decimals'),
    rangoLogo: text('rango_logo'),
    source: dataSource('source').notNull(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    unique('stock_coverage_run_token')
      .on(
        table.coverageRunId,
        table.stockIssuer,
        table.assetId,
        table.blockchain,
        table.issuerNetwork,
        table.address,
      )
      .nullsNotDistinct(),
  ],
);

export const quoteResult = pgTable(
  'quote_result',
  {
    quotesRunId: text('quotes_run_id')
      .notNull()
      .references(() => quotesRun.id),
    sourceBlockchain: text('source_blockchain').notNull(),
    sourceAddress: text('source_address'),
    destinationBlockchain: text('destination_blockchain').notNull(),
    destinationAddress: text('destination_address').notNull(),
    outcome: quoteOutcome('outcome').notNull(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull(),
    latencyMs: integer('latency_ms').notNull(),
    stepCount: integer('step_count'),
    protocolFeeUsd: doublePrecision('protocol_fee_usd'),
    rangoFeeUsd: doublePrecision('rango_fee_usd'),
  },
  (table) => [
    unique('quote_result_run_test_case')
      .on(
        table.quotesRunId,
        table.sourceBlockchain,
        table.sourceAddress,
        table.destinationBlockchain,
        table.destinationAddress,
      )
      .nullsNotDistinct(),
  ],
);
