import type { ReactNode } from 'react';
import type { StockTokenPageNavEntry } from 'src/app/details/coverage/[runId]/_lib/types';

import Link from 'next/link';

import { FIRST_PAGE } from 'src/constants/mod';

const PAGE_LINK_CLASS_NAME =
  'block rounded px-3 py-1 text-sm text-neutral-600 hover:bg-neutral-100';
const CURRENT_PAGE_CLASS_NAME =
  'block rounded bg-neutral-900 px-3 py-1 text-sm text-white';
const DISABLED_ADJACENT_PAGE_CLASS_NAME =
  'block cursor-not-allowed px-3 py-1 text-sm text-neutral-300';

export function StockTokenPageNav({
  label,
  page,
  pageCount,
  rangeLabel,
  pageNavEntries,
  getPageHref,
}: {
  label: string;
  page: number;
  pageCount: number;
  rangeLabel: string;
  pageNavEntries: StockTokenPageNavEntry[];
  getPageHref: (page: number) => string;
}): ReactNode {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-neutral-600 tabular-nums">{rangeLabel}</p>
      <nav aria-label={label}>
        <ul className="flex flex-wrap items-center gap-1">
          <li>
            <AdjacentPageLink
              title="Prev"
              targetPage={page - 1}
              pageCount={pageCount}
              getPageHref={getPageHref}
            />
          </li>
          {pageNavEntries.map((pageNavEntry) =>
            typeof pageNavEntry === 'string' ? (
              <li key={pageNavEntry} aria-hidden="true">
                <span className="block px-2 py-1 text-sm text-neutral-400">
                  …
                </span>
              </li>
            ) : (
              <li key={pageNavEntry}>
                <Link
                  href={getPageHref(pageNavEntry)}
                  aria-current={pageNavEntry === page ? 'page' : undefined}
                  className={
                    pageNavEntry === page
                      ? CURRENT_PAGE_CLASS_NAME
                      : PAGE_LINK_CLASS_NAME
                  }>
                  {pageNavEntry}
                </Link>
              </li>
            ),
          )}
          <li>
            <AdjacentPageLink
              title="Next"
              targetPage={page + 1}
              pageCount={pageCount}
              getPageHref={getPageHref}
            />
          </li>
        </ul>
      </nav>
    </div>
  );
}

function AdjacentPageLink({
  title,
  targetPage,
  pageCount,
  getPageHref,
}: {
  title: string;
  targetPage: number;
  pageCount: number;
  getPageHref: (page: number) => string;
}): ReactNode {
  if (targetPage < FIRST_PAGE || targetPage > pageCount) {
    return (
      <span aria-disabled="true" className={DISABLED_ADJACENT_PAGE_CLASS_NAME}>
        {title}
      </span>
    );
  }

  return (
    <Link href={getPageHref(targetPage)} className={PAGE_LINK_CLASS_NAME}>
      {title}
    </Link>
  );
}
