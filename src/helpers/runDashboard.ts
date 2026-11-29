import type { BenchmarkCategoryId } from 'src/types/mod';

import { CATEGORY_PARAM, PAGE_PARAM } from 'src/constants/mod';

export function getRunDashboardPageHref(
  categoryId: BenchmarkCategoryId,
  page: number,
): string {
  return `/?${new URLSearchParams({
    [CATEGORY_PARAM]: categoryId,
    [PAGE_PARAM]: String(page),
  }).toString()}`;
}
