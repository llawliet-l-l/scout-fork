import type { ChainStatus } from 'src/types/blockchains';
import type { StockIssuer } from 'src/types/sources';

export type StockToken = {
  stockIssuer: StockIssuer;
  assetId: string;
  issuerNetwork: string;
  blockchain: string | null;
  address: string;
  isListed: boolean;
  chainStatus: ChainStatus;
  rangoPrice: number | null;
  rangoSymbol: string | null;
  rangoDecimals: number | null;
  rangoLogo: string | null;
};

export type RunStockTokens = {
  stockTokens: StockToken[];
};
