import type { ReactNode } from 'react';
import type { BenchmarkCategoryId } from 'src/constants/mod';

import Link from 'next/link';

import { BENCHMARK_CATEGORIES, FIRST_PAGE } from 'src/constants/mod';
import { getRunDashboardPageHref } from 'src/helpers/mod';

export function CategoryTabs({
  selectedCategoryId,
}: {
  selectedCategoryId: BenchmarkCategoryId;
}): ReactNode {
  return (
    <nav aria-label="Benchmark Categories">
      <ul className="flex gap-1 border-b border-neutral-200">
        {BENCHMARK_CATEGORIES.map(({ id, title, isEnabled }) => {
          if (!isEnabled) {
            return (
              <li key={id}>
                <span
                  aria-disabled="true"
                  title="Not measured yet"
                  className="block cursor-not-allowed px-4 py-2 text-sm text-neutral-300">
                  {title}
                </span>
              </li>
            );
          }
          const isSelected = id === selectedCategoryId;

          return (
            <li key={id}>
              <Link
                href={getRunDashboardPageHref(id, FIRST_PAGE)}
                aria-current={isSelected ? 'page' : undefined}
                className={
                  isSelected
                    ? '-mb-px block border-b-2 border-neutral-900 px-4 py-2 text-sm font-medium'
                    : 'block px-4 py-2 text-sm text-neutral-500 hover:text-neutral-900'
                }>
                {title}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
