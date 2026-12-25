import type { SourceType } from 'src/constants/mod';
import type {
  ListedStockToken,
  SourceToken,
  TestCase,
} from 'src/services/quotesRuns/types';

const TEST_AMOUNT_USD = 100;
const TEST_AMOUNT_SIGNIFICANT_DIGITS = 8;
const STABLECOIN_TEST_AMOUNT = String(TEST_AMOUNT_USD);

export type ListedTokenTestCases = {
  testCases: TestCase[];
  skippedCount: number;
};

export function buildTestCases(
  listedToken: ListedStockToken,
  sourceBlockchain: string,
  sourceTokens: ReadonlyArray<SourceToken>,
): ListedTokenTestCases {
  const testCases: TestCase[] = [];
  let skippedCount = 0;
  for (const { address, symbol, decimals, rangoPrice } of sourceTokens) {
    const sourceTokenPrice = getSourceTokenPriceOrNull(
      address,
      rangoPrice,
      decimals,
    );
    if (sourceTokenPrice === null) {
      skippedCount += 1;
      continue;
    }
    testCases.push({
      sourceBlockchain,
      sourceAddress: address,
      sourceSymbol: symbol,
      destinationBlockchain: listedToken.blockchain,
      destinationAddress: listedToken.address,
      destinationSymbol: listedToken.rangoSymbol,
      amount: getTestAmount(sourceTokenPrice),
    });
  }

  return { testCases, skippedCount };
}

function getSourceTokenPriceOrNull(
  address: string | null,
  rangoPrice: number | null,
  decimals: number,
): SourceTokenPrice | null {
  if (address !== null) {
    return { sourceType: 'stablecoin', rangoPrice, decimals };
  }
  if (rangoPrice === null) {
    return null;
  }

  return { sourceType: 'native', rangoPrice, decimals };
}

export type SourceTokenPrice =
  | {
      sourceType: Extract<SourceType, 'native'>;
      rangoPrice: number;
      decimals: number;
    }
  | {
      sourceType: Extract<SourceType, 'stablecoin'>;
      rangoPrice: number | null;
      decimals: number;
    };

export function getTestAmount(sourceToken: SourceTokenPrice): string {
  switch (sourceToken.sourceType) {
    case 'stablecoin':
      return STABLECOIN_TEST_AMOUNT;
    case 'native':
      return getAmountCappedAtDecimals(
        getPlainDecimal(
          (TEST_AMOUNT_USD / sourceToken.rangoPrice).toPrecision(
            TEST_AMOUNT_SIGNIFICANT_DIGITS,
          ),
        ),
        sourceToken.decimals,
      );
  }
}

function getPlainDecimal(numberText: string): string {
  const [mantissa = '', exponentText] = numberText.split('e');
  if (exponentText === undefined) {
    return mantissa;
  }
  const exponent = Number(exponentText);
  const [integerDigits = '', fractionDigits = ''] = mantissa.split('.');
  const digits = `${integerDigits}${fractionDigits}`;
  const pointIndex = integerDigits.length + exponent;
  if (pointIndex <= 0) {
    return `0.${'0'.repeat(-pointIndex)}${digits}`;
  }
  if (pointIndex >= digits.length) {
    return `${digits}${'0'.repeat(pointIndex - digits.length)}`;
  }

  return `${digits.slice(0, pointIndex)}.${digits.slice(pointIndex)}`;
}

function getAmountCappedAtDecimals(amount: string, decimals: number): string {
  const [integerDigits = '', fractionDigits = ''] = amount.split('.');
  const cappedFraction = fractionDigits.slice(0, decimals).replace(/0+$/, '');

  return cappedFraction === ''
    ? integerDigits
    : `${integerDigits}.${cappedFraction}`;
}
