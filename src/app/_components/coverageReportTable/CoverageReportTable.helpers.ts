import {
  TENTHS_OF_PERCENT_PER_RATIO,
  TENTHS_PER_PERCENT,
} from 'src/app/_components/coverageReportTable/CoverageReportTable.constants';

export function getTargetText(target: number): string {
  const percentText = getPercentText(target);

  return target >= 1 ? percentText : `≥ ${percentText}`;
}

export function getPercentText(ratio: number): string {
  const percent =
    Math.floor(ratio * TENTHS_OF_PERCENT_PER_RATIO) / TENTHS_PER_PERCENT;

  return `${percent.toFixed(1)}%`;
}
