import type { CHAIN_STATUSES } from 'src/constants/mod';

export type IssuerNetwork =
  | 'Ethereum'
  | 'BinanceSmartChain'
  | 'BSC'
  | 'Optimism'
  | 'Arbitrum'
  | 'Solana'
  | 'Ton'
  | 'Tron'
  | 'Monad'
  | 'XLayer'
  | 'HyperEVM'
  | 'Mantle'
  | 'Ink';

export type ChainStatus = (typeof CHAIN_STATUSES)[number];
