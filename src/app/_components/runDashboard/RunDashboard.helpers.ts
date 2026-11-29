import type { ReadonlyURLSearchParams } from 'next/navigation';
import type { RunDashboardParams } from 'src/types/mod';

import {
  BENCHMARK_CATEGORIES,
  CATEGORY_PARAM,
  FIRST_PAGE,
  PAGE_NUMBER_PATTERN,
  PAGE_PARAM,
} from 'src/constants/mod';

export function getRunDashboardParams(
  searchParams: URLSearchParams | ReadonlyURLSearchParams,
): RunDashboardParams {
  const categoryId = searchParams.get(CATEGORY_PARAM);
  const pageText = searchParams.get(PAGE_PARAM) ?? '';

  return {
    category:
      BENCHMARK_CATEGORIES.find(
        ({ id, isEnabled }) => isEnabled && id === categoryId,
      ) ?? BENCHMARK_CATEGORIES[0],
    page: PAGE_NUMBER_PATTERN.test(pageText) ? Number(pageText) : FIRST_PAGE,
  };
}
