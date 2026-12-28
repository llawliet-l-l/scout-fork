export type SourceType = 'native' | 'stablecoin';

export type QuoteConfig = {
  queueMaxConcurrency: number;
  quoteCallsPerSecondPerMessage: number;
};
