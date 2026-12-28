import type { QuoteConfig } from 'src/types/mod';

export const QUOTE_CONFIG: Readonly<QuoteConfig> = {
  queueMaxConcurrency: 2,
  quoteCallsPerSecondPerMessage: 1,
};
