'use client';

import type { ReactNode } from 'react';

import Link from 'next/link';
import { Suspense, use } from 'react';

import { RawDataView } from 'src/app/details/coverage/[runId]/_components/rawDataView/mod';
import { FIRST_PAGE } from 'src/constants/mod';
import { getRunDashboardPageHref } from 'src/helpers/mod';

export default function CoverageRunDetailsPage({
  params,
}: PageProps<'/details/coverage/[runId]'>): ReactNode {
  const { runId } = use(params);

  return (
    <main className="mx-auto min-h-screen max-w-6xl bg-white px-4 py-10 text-neutral-900">
      <Link
        href={getRunDashboardPageHref('coverage', FIRST_PAGE)}
        className="text-sm text-neutral-500 hover:underline">
        ← All Runs
      </Link>
      <h1 className="mt-2 mb-6 text-3xl font-semibold tracking-tight">
        Coverage raw data
      </h1>
      <p className="mb-6 font-mono text-sm text-neutral-500">{runId}</p>
      <Suspense>
        <RawDataView runId={runId} />
      </Suspense>
    </main>
  );
}
