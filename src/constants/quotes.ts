import type { QuoteConfig, Stablecoin, StablecoinChain } from 'src/types/mod';

const TOP_BLOCKCHAINS: ReadonlyArray<string> = [
  'ETH',
  'TRON',
  'BTC',
  'SOLANA',
  'BSC',
];

export const QUOTE_CONFIG: Readonly<QuoteConfig> = {
  testCasesPerMessage: 60,
  queueMaxConcurrency: 2,
  quoteCallsPerSecondPerMessage: 1,
  topBlockchains: TOP_BLOCKCHAINS,
};

export const STABLECOIN_ADDRESS_BY_CHAIN: Readonly<
  Record<StablecoinChain, Partial<Readonly<Record<Stablecoin, string>>>>
> = {
  ETH: {
    USDC: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
    USDT: '0xdac17f958d2ee523a2206206994597c13d831ec7',
  },
  BSC: {
    USDC: '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d',
    USDT: '0x55d398326f99059ff775485246999027b3197955',
  },
  BASE: {
    USDC: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
    USDT: '0xfde4c96c8593536e31f229ea8f37b2ada2699bb2',
  },
  ARBITRUM: {
    USDC: '0xaf88d065e77c8cc2239327c5edb3a432268e5831',
    USDT0: '0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9',
  },
  OPTIMISM: {
    USDC: '0x0b2c639c533813f4aa9d7837caf62653d097ff85',
    USDT0: '0x01bff41798a0bcf287b996046ca68b395dbc1071',
  },
  POLYGON: {
    USDC: '0x3c499c542cef5e3811e1192ce70d8cc03d5c3359',
    USDT0: '0xc2132d05d31c914a87c6611c10748aeb04b58e8f',
  },
  AVAX_CCHAIN: {
    USDC: '0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e',
    USDT: '0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7',
  },
  ZKSYNC: {
    USDC: '0x1d17cbcf0d6d143135ae902365d2e5e2a16538d4',
    USDT: '0x493257fd37edb34451f62edf8d2a0c418852ba4c',
  },
  LINEA: {
    USDC: '0x176211869ca2b568f2a7d4ee941e073a821ee1ff',
    USDT: '0xa219439258ca9da29e9cc4ce5596924745e12b93',
  },
  SCROLL: {
    USDC: '0x06efdbff2a14a7c8e15944d1f4a48f9f95f663a4',
    USDT: '0xf55bec9cafdbe8730f096aa55dad6d22d44099df',
  },
  MODE: {
    USDC: '0xd988097fb8612cc24eec14542bc03424c656005f',
    USDT: '0xf0f161fda2712db8b566946122a5af183995e2ed',
  },
  ZORA: {
    USDC: '0xcccccccc7021b32ebb4e8c08314bd62f7c653ec4',
  },
  TAIKO: {
    USDC: '0x07d83526730c7438048d55a4fc0b850e2aab6f0b',
    USDT: '0x2def195713cf4a606b49d07e520e22c17899a736',
  },
  SONIC: {
    USDC: '0x29219dd400f2bf60e5a23d13be72b486d4038894',
    USDT: '0x6047828dc181963ba44974801ff68e538da5eaf9',
  },
  FANTOM: {
    USDC: '0x28a92dde19d9989f39a49905d7c9c2fac7799bdf',
    USDT: '0xcc1b99ddac1a33c201a742a1851662e87bc7f22c',
  },
  CRONOS: {
    USDC: '0x3d7f2c478aafdb65542bcb44bceec05849999d2d',
    USDT: '0x66e428c3f67a68878562e79a0234c1f83c208770',
  },
  AURORA: {
    USDC: '0x368ebb46aca6b8d0787c96b2b20bd3cc3f2c45f7',
    USDT: '0x80da25da4d783e57d2fcda0436873a193a4beccf',
  },
  MOONBEAM: {
    USDC: '0xffffffff7d2b0b761af01ca8e25242976ac0ad7d',
    USDT: '0xffffffffea09fb06d082fd1275cd48b191cbcd1d',
  },
  CELO: {
    USDC: '0xceba9300f2b948710d2653dd7b07f33a8b32118c',
    USDT: '0x48065fbbe25f71c9282ddf5e1cd6d6a887483d5e',
  },
  GNOSIS: {
    USDC: '0x2a22f9c3b484c3629090feed35f17ff8f88f76f0',
    USDT: '0x4ecaba5870353805a9f068101a40e0f32ed605c6',
  },
  METIS: {
    USDC: '0xea32a96608495e54156ae48931a7c20f0dcc1a21',
    USDT: '0xbb06dca3ae6887fabf931640f67cab3e3a16f4dc',
  },
  XLAYER: {
    USDC: '0xb6ceceab302e2e4948951ee7843fc24e92933061',
    USDT0: '0x779ded0c9e1022225f8e0630b35a9b54be713736',
  },
  IOTA: {
    USDC: '0xfbda5f676cb37624f28265a144a48b0d6e87d3b6',
    USDT: '0xc1b8045a6ef2934cf0f78b0dbd489969fa9be7e4',
  },
  KATANA: {
    USDC: '0x203a662b0bd271a6ed5a60edfbd04bfce608fd36',
    USDT: '0x2dca96907fde857dd3d816880a0df407eeb2d2f2',
  },
  MEGAETH: {
    USDT0: '0xb8ce59fc3717ada4c02eadf9682a9e934f625ebb',
  },
  BERACHAIN: {
    USDC: '0x549943e04f40284185054145c6e4e9568c1d3241',
    USDT0: '0x779ded0c9e1022225f8e0630b35a9b54be713736',
  },
  UNICHAIN: {
    USDC: '0x078d782b760474a361dda0af3839290b0ef57ad6',
    USDT0: '0x9151434b16b9763660705744891fa906f660ecc5',
  },
  SONEIUM: {
    USDC: '0xba9986d2381edf1da03b0b9c1f8b00dc4aacc369',
    USDT: '0x3a337a6ada9d885b6ad95ec48f9b75f197b5ae35',
  },
  MONAD: {
    USDC: '0x754704bc059f8c67012fed69bc8a327a5aafb603',
    USDT0: '0xe7cd86e13ac4309349f30b3435a9d337750fc82d',
  },
  PLASMA: {
    USDC: '0x2d661c89d812261039af9764eceaaee884f5f67f',
    USDT0: '0xb8ce59fc3717ada4c02eadf9682a9e934f625ebb',
  },
  HYPEREVM: {
    USDC: '0xb88339cb7199b77e23db6e890353e22632ba630f',
    USDT0: '0xb8ce59fc3717ada4c02eadf9682a9e934f625ebb',
  },
  CITREA: {
    USDC: '0xe045e6c36cf77faa2cfb54466d71a3aef7bbe839',
    USDT: '0x9f3096bac87e7f03dc09b0b416eb0df837304dc4',
  },
  STABLE: {
    USDT0: '0x779ded0c9e1022225f8e0630b35a9b54be713736',
  },
  ARC: {
    USDC: '0x3600000000000000000000000000000000000000',
  },
  BOBA: {
    USDC: '0x66a2a913e447d6b4bf33efbec43aaef87890fbbc',
    USDT: '0x5de1677344d3cb0d7d465c10b72a8f60699c062d',
  },
  FUSE: {
    USDC: '0xc6bc407706b7140ee8eef2f86f9504651b63e7f9',
    USDT: '0x3695dd1d1d43b794c0b13eb8be8419eb3ac22bf7',
  },
  KCC: {
    USDC: '0x980a5afef3d17ad98635f6c5aebcbaeded3c3430',
    USDT: '0x0039f574ee5cc39bdd162e9a88e3eb1f111baf48',
  },
  TELOS: {
    USDC: '0xf1815bd50389c46847f0bda824ec8da914045d14',
    USDT: '0x674843c06ff83502ddb4d37c2e09c01cda38cbc8',
  },
  SOLANA: {
    USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    USDT: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  },
  TRON: {
    USDT: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
    USDC: 'TEkxiTehnzSmSe2XqrBj4w32RUN966rdz8',
  },
  TON: {
    USDT: 'EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs',
  },
};
