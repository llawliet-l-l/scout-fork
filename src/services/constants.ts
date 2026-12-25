import 'server-only';

export const RANGO_API_KEY = process.env.RANGO_API_KEY;
export const RANGO_API_BASE_URL =
  process.env.RANGO_API_BASE_URL || 'https://api.rango.exchange';
export const DATABASE_URL = process.env.DATABASE_URL;
