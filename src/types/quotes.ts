export type SourceType = 'native' | 'stablecoin';

export type QuoteConfig = {
  testCasesPerMessage: number;
  queueMaxConcurrency: number;
  quoteCallsPerSecondPerMessage: number;
  topBlockchains: ReadonlyArray<string>;
};

export type Stablecoin = 'USDC' | 'USDT' | 'USDT0';

export type StablecoinChain =
  | 'ETH'
  | 'BSC'
  | 'BASE'
  | 'ARBITRUM'
  | 'OPTIMISM'
  | 'POLYGON'
  | 'AVAX_CCHAIN'
  | 'ZKSYNC'
  | 'LINEA'
  | 'SCROLL'
  | 'MODE'
  | 'ZORA'
  | 'TAIKO'
  | 'SONIC'
  | 'FANTOM'
  | 'CRONOS'
  | 'AURORA'
  | 'MOONBEAM'
  | 'CELO'
  | 'GNOSIS'
  | 'METIS'
  | 'XLAYER'
  | 'IOTA'
  | 'KATANA'
  | 'MEGAETH'
  | 'BERACHAIN'
  | 'UNICHAIN'
  | 'SONEIUM'
  | 'MONAD'
  | 'PLASMA'
  | 'HYPEREVM'
  | 'CITREA'
  | 'STABLE'
  | 'ARC'
  | 'BOBA'
  | 'FUSE'
  | 'KCC'
  | 'TELOS'
  | 'SOLANA'
  | 'TRON'
  | 'TON';
