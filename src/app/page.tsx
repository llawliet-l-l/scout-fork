'use client';

import type { ReactNode } from 'react';

import { Suspense } from 'react';

import { RunDashboard } from 'src/app/_components/runDashboard/mod';

export default function HomePage(): ReactNode {
  return (
    <main className="mx-auto min-h-screen max-w-4xl bg-white px-4 py-10 text-neutral-900">
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">Scout</h1>
      <Suspense>
        <RunDashboard />
      </Suspense>
    </main>
  );
}
