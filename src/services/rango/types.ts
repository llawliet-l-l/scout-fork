import type { Asset } from '@rango-dev/sdk';
import type { quoteOutcome } from 'src/services/database/mod';

export type QuoteSwap = {
  from: Asset;
  to: Asset;
  amount: string;
};

export type QuoteOutcome = (typeof quoteOutcome.enumValues)[number];

export type RouteCost = {
  stepCount: number;
  protocolFeeUsd: number;
  rangoFeeUsd: number;
};

export type QuotesAttempt = {
  latencyMs: number;
  fetchedAt: Date;
} & (
  | { outcome: 'route'; cost: RouteCost }
  | { outcome: 'no_route' }
  | { outcome: 'quote_error'; error: unknown }
);
