import type { StockTokenCounts } from 'src/types/mod';

export const NO_STOCK_TOKEN_COUNTS: StockTokenCounts = {
  listedOnEnabledChain: 0,
  onEnabledOrUnsupportedChain: 0,
  onDisabledChain: 0,
  listedWithRangoPrice: 0,
  listed: 0,
  listedWithAllMetadata: 0,
};
