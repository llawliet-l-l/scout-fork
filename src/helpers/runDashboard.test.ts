import { describe, expect, test } from 'vitest';

import { FIRST_PAGE } from 'src/constants/mod';
import { getRunDashboardPageHref } from 'src/helpers/runDashboard';

const PAGE_3 = 3;

describe('Run dashboard page href', () => {
  test('names the category and the page', () => {
    const href = getRunDashboardPageHref('coverage', PAGE_3);

    expect(href).toBe('/?category=coverage&page=3');
  });

  test('names page 1 too, so a tab links to its first page', () => {
    const href = getRunDashboardPageHref('coverage', FIRST_PAGE);

    expect(href).toBe('/?category=coverage&page=1');
  });
});
