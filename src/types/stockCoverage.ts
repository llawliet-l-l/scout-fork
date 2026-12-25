import type { Token } from 'rango-sdk';
import type { ChainStatus, IssuerNetwork } from 'src/types/blockchains';
import type { StockIssuer } from 'src/types/sources';

export type IssuerStockToken = {
  stockIssuer: StockIssuer;
  assetId: string;
  issuerSymbol: string;
  issuerNetwork: IssuerNetwork;
  blockchain: string | null;
  address: string;
};

export type StockTokenCoverage = IssuerStockToken & {
  chainStatus: ChainStatus;
  listedToken: Token | null;
};
