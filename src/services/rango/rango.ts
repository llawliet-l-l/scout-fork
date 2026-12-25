import 'server-only';

import { RangoClient as LegacyRangoClient } from 'rango-sdk';

import { RANGO_API_BASE_URL, RANGO_API_KEY } from 'src/services/mod';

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
