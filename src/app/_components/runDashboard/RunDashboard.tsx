'use client';

import type { ReactNode } from 'react';

import { useSearchParams } from 'next/navigation';

import { CategoryTabs } from 'src/app/_components/categoryTabs/mod';
import { getRunDashboardParams } from 'src/app/_components/runDashboard/RunDashboard.helpers';
import { RunList } from 'src/app/_components/runList/mod';

export function RunDashboard(): ReactNode {
  const { category, page } = getRunDashboardParams(useSearchParams());

  return (
    <div className="flex flex-col gap-6">
      <CategoryTabs selectedCategoryId={category.id} />
      {category.id === 'route-availability' && (
        <p className="text-sm text-neutral-500">
          Route Availability has no Report yet. Its quotes Runs are listed
          below.
        </p>
      )}
      <RunList category={category} page={page} />
    </div>
  );
}
