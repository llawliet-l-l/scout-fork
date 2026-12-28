import type { SourceType } from 'src/constants/mod';

const TEST_AMOUNT_USD = 100;
const TEST_AMOUNT_SIGNIFICANT_DIGITS = 8;
const STABLECOIN_TEST_AMOUNT = String(TEST_AMOUNT_USD);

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
