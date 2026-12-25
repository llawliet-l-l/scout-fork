import { describe, expect, test } from 'vitest';

import { buildTestCases } from 'src/services/quotesRuns/quotePlanning';

const STOCK_ADDRESS = '0x1000000000000000000000000000000000000001';
const ETH_USDC_ADDRESS = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
const ETH_USDT_ADDRESS = '0xdAC17F958D2ee523a2206206994597C13D831ec7';
const ETH_NATIVE_COIN_RANGO_PRICE = 3000;

const ETH_NATIVE_COIN_TEST_AMOUNT = '0.033333333';
const STABLECOIN_TEST_AMOUNT = '100';
const NATIVE_COIN_DECIMALS = 18;
const STABLECOIN_DECIMALS = 6;

const ETH_LISTED_TOKEN = {
  blockchain: 'ETH',
  address: STOCK_ADDRESS,
  rangoSymbol: 'STOCKx',
};

const PRICED_ETH = {
  address: null,
  symbol: 'ETH',
  decimals: NATIVE_COIN_DECIMALS,
  rangoPrice: ETH_NATIVE_COIN_RANGO_PRICE,
};
const UNPRICED_ETH = { ...PRICED_ETH, rangoPrice: null };
const ETH_USDC = {
  address: ETH_USDC_ADDRESS,
  symbol: 'USDC',
  decimals: STABLECOIN_DECIMALS,
  rangoPrice: 1,
};
const UNPRICED_ETH_USDC = { ...ETH_USDC, rangoPrice: null };
const ETH_USDT = {
  address: ETH_USDT_ADDRESS,
  symbol: 'USDT',
  decimals: STABLECOIN_DECIMALS,
  rangoPrice: 1,
};

function buildEthTestCase({
  address,
  symbol,
}: {
  address: string | null;
  symbol: string;
}): Record<string, unknown> {
  return {
    sourceBlockchain: 'ETH',
    sourceAddress: address,
    sourceSymbol: symbol,
    destinationBlockchain: 'ETH',
    destinationAddress: STOCK_ADDRESS,
    destinationSymbol: 'STOCKx',
    amount:
      address === null ? ETH_NATIVE_COIN_TEST_AMOUNT : STABLECOIN_TEST_AMOUNT,
  };
}

describe('Test Cases of a Listed Stock Token', () => {
  test("gives a Same-chain Test Case, with its Rango symbols and Test Amount, from its chain's priced Native Coin and each Stablecoin, in their order, and skips none", () => {
    const { testCases, skippedCount } = buildTestCases(
      ETH_LISTED_TOKEN,
      'ETH',
      [ETH_USDC, PRICED_ETH, ETH_USDT],
    );

    expect(testCases).toEqual([
      buildEthTestCase(ETH_USDC),
      buildEthTestCase(PRICED_ETH),
      buildEthTestCase(ETH_USDT),
    ]);
    expect(skippedCount).toBe(0);
  });

  test('still gives the Stablecoin Test Case when the Native Coin has no Rango Price, and counts the skipped Native Coin Test Case', () => {
    const { testCases, skippedCount } = buildTestCases(
      ETH_LISTED_TOKEN,
      'ETH',
      [UNPRICED_ETH, ETH_USDC],
    );

    expect(testCases).toEqual([buildEthTestCase(ETH_USDC)]);
    expect(skippedCount).toBe(1);
  });

  test('gives a Test Case from a Stablecoin with no Rango Price, since a Stablecoin is taken at $1', () => {
    const { testCases, skippedCount } = buildTestCases(
      ETH_LISTED_TOKEN,
      'ETH',
      [PRICED_ETH, UNPRICED_ETH_USDC],
    );

    expect(testCases).toEqual([
      buildEthTestCase(PRICED_ETH),
      buildEthTestCase(UNPRICED_ETH_USDC),
    ]);
    expect(skippedCount).toBe(0);
  });

  test('gives only the Stablecoin Test Cases on a chain with no Native Coin, and skips none', () => {
    const { testCases, skippedCount } = buildTestCases(
      ETH_LISTED_TOKEN,
      'ETH',
      [ETH_USDC, ETH_USDT],
    );

    expect(testCases).toEqual([
      buildEthTestCase(ETH_USDC),
      buildEthTestCase(ETH_USDT),
    ]);
    expect(skippedCount).toBe(0);
  });

  test('gives no Test Case and skips none on a chain with no Source Tokens', () => {
    const { testCases, skippedCount } = buildTestCases(
      ETH_LISTED_TOKEN,
      'ETH',
      [],
    );

    expect(testCases).toEqual([]);
    expect(skippedCount).toBe(0);
  });
});
