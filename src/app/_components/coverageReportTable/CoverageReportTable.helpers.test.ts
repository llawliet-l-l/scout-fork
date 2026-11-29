import { describe, expect, test } from 'vitest';

import {
  getPercentText,
  getTargetText,
} from 'src/app/_components/coverageReportTable/CoverageReportTable.helpers';

const COVERAGE_TARGET = 0.95;
const METADATA_COVERAGE_TARGET = 1;
const RATIO_JUST_BELOW_95_PERCENT = 0.9496;
const RATIO_JUST_BELOW_100_PERCENT = 0.9996;
const RATIO_OF_1_1_PERCENT = 0.011;

describe('the Coverage Report text', () => {
  test('shows a Target below 100% as a minimum', () => {
    expect(getTargetText(COVERAGE_TARGET)).toBe('≥ 95.0%');
  });

  test('shows a Target of 100% without a minimum sign', () => {
    expect(getTargetText(METADATA_COVERAGE_TARGET)).toBe('100.0%');
  });

  test('rounds a ratio down to one decimal place', () => {
    expect(getPercentText(RATIO_JUST_BELOW_95_PERCENT)).toBe('94.9%');
    expect(getPercentText(1)).toBe('100.0%');
  });

  test('keeps a ratio of exactly 1.1% at 1.1%', () => {
    expect(getPercentText(RATIO_OF_1_1_PERCENT)).toBe('1.1%');
  });

  test('never shows a ratio below 100% as 100.0%', () => {
    expect(getPercentText(RATIO_JUST_BELOW_100_PERCENT)).toBe('99.9%');
  });
});
