import { QUOTE_CONFIG } from 'src/constants/mod';

export const MILLISECONDS_PER_SECOND = 1_000;
export const CALL_GAP_MS =
  MILLISECONDS_PER_SECOND / QUOTE_CONFIG.quoteCallsPerSecondPerMessage;
