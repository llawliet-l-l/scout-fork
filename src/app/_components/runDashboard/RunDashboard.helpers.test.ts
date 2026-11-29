import { describe, expect, test } from 'vitest';

import { getRunDashboardParams } from 'src/app/_components/runDashboard/RunDashboard.helpers';
import { BENCHMARK_CATEGORIES, FIRST_PAGE } from 'src/constants/mod';

const PAGE_3 = 3;

describe('Run dashboard params', () => {
  test('reads the category and the page', () => {
    const params = getRunDashboardParams(
      new URLSearchParams('category=coverage&page=3'),
    );

    expect(params).toMatchObject({
      category: { id: 'coverage' },
      page: PAGE_3,
    });
  });

  test.each<[string, string]>([
    ['a missing page', 'category=coverage'],
    ['a page that is not a whole number from 1', 'category=coverage&page=0'],
  ])('reads %s as page 1', (_, query) => {
    const params = getRunDashboardParams(new URLSearchParams(query));

    expect(params.page).toBe(FIRST_PAGE);
  });

  test.each<[string, string]>([
    ['a missing category', 'page=1'],
    ['an unknown category', 'category=unknown&page=1'],
    ['a category that is off', 'category=cost&page=1'],
  ])('reads %s as the first Benchmark Category', (_, query) => {
    const params = getRunDashboardParams(new URLSearchParams(query));

    expect(params.category.id).toBe(BENCHMARK_CATEGORIES[0].id);
  });
});
