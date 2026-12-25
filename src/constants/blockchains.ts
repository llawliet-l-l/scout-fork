import type { IssuerNetwork } from 'src/types/mod';

export const RANGO_CHAIN_BY_ISSUER_NETWORK: Readonly<
  Record<IssuerNetwork, string | null>
> = {
  Ethereum: 'ETH',
  // xStocks uses this name.
  BinanceSmartChain: 'BSC',
  // bStocks uses this name.
  BSC: 'BSC',
  Optimism: 'OPTIMISM',
  Arbitrum: 'ARBITRUM',
  Solana: 'SOLANA',
  Ton: 'TON',
  Tron: 'TRON',
  Monad: 'MONAD',
  XLayer: 'XLAYER',
  HyperEVM: 'HYPEREVM',
  Mantle: null,
  Ink: null,
};

export const CHAIN_STATUSES = ['enabled', 'disabled', 'unsupported'] as const;
