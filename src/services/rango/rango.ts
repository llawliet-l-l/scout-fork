import 'server-only';

import type { Quote } from '@rango-dev/sdk';
import type { QuotesAttempt, QuoteSwap } from 'src/services/rango/types';

import { RangoClient, SdkError } from '@rango-dev/sdk';
import { RangoClient as LegacyRangoClient } from 'rango-sdk';

import { RANGO_API_BASE_URL, RANGO_API_KEY } from 'src/services/mod';

const NO_RESULT_ERROR_TYPE = 'NO_RESULT';

let legacyRangoClient: LegacyRangoClient | undefined;

export function getLegacyRangoClient(): LegacyRangoClient {
  if (legacyRangoClient) {
    return legacyRangoClient;
  }

  if (!RANGO_API_KEY) {
    throw new Error('RANGO_API_KEY is not set');
  }

  legacyRangoClient = new LegacyRangoClient(RANGO_API_KEY, RANGO_API_BASE_URL);

  return legacyRangoClient;
}

let rangoClient: RangoClient | undefined;

function getRangoClient(): RangoClient {
  if (rangoClient) {
    return rangoClient;
  }

  if (!RANGO_API_KEY) {
    throw new Error('RANGO_API_KEY is not set');
  }

  rangoClient = new RangoClient({
    apiKey: RANGO_API_KEY,
    baseUrl: RANGO_API_BASE_URL,
  });

  return rangoClient;
}

export async function tryFetchQuotes(swap: QuoteSwap): Promise<QuotesAttempt> {
  const client = getRangoClient();
  const startedAt = performance.now();

  try {
    const quotesResult = await client.quotes(swap.from, swap.to, swap.amount);
    const latencyMs = Math.round(performance.now() - startedAt);
    const fetchedAt = new Date();
    const route = quotesResult.data.find(
      ({ metadata }) => metadata.error === undefined,
    );

    if (!route) {
      return { latencyMs, fetchedAt, outcome: 'no_route' };
    }

    const { swaps } = route.data;

    return {
      latencyMs,
      fetchedAt,
      outcome: 'route',
      cost: {
        stepCount: swaps.length,
        protocolFeeUsd: getFeeUsd(swaps, 'Swapper Fee'),
        rangoFeeUsd: getFeeUsd(swaps, 'Rango Fee'),
      },
    };
  } catch (error) {
    const latencyMs = Math.round(performance.now() - startedAt);
    const fetchedAt = new Date();
    const isNoResult =
      error instanceof SdkError && error.type === NO_RESULT_ERROR_TYPE;

    if (isNoResult) {
      return { latencyMs, fetchedAt, outcome: 'no_route' };
    }

    return { latencyMs, fetchedAt, outcome: 'quote_error', error };
  }
}

function getFeeUsd(swaps: Quote['swaps'], feeName: string): number {
  return swaps
    .flatMap(({ fee }) => fee)
    .filter(({ name }) => name === feeName)
    .reduce((total, fee) => total + Number(fee.amount) * (fee.price ?? 0), 0);
}
