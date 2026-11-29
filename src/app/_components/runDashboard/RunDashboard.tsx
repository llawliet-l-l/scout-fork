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
      <RunList category={category} page={page} />
    </div>
  );
}
