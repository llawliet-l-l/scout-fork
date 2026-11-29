import type { RunsPage } from 'src/types/mod';

import { http, HttpResponse } from 'msw';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import { fetchRunsPage } from 'src/app/_components/runList/RunList.helpers';
import {
  BENCHMARK_CATEGORIES,
  HTTP_INTERNAL_SERVER_ERROR,
} from 'src/constants/mod';
import { httpClient } from 'src/services/httpClient/mod';
import { server } from 'src/test-utils/mod';

const PAGE_3 = 3;
const TEST_ORIGIN = 'http://localhost';
const RUNS_LIST_URL = `${TEST_ORIGIN}/api/runs`;
const RUNS_PAGE: RunsPage = { runs: [], totalRuns: 0 };

beforeAll(() => {
  httpClient.defaults.baseURL = TEST_ORIGIN;
});

afterAll(() => {
  httpClient.defaults.baseURL = undefined;
});

describe('Runs page fetch', () => {
  test('returns the page the runs list sends', async () => {
    server.use(http.get(RUNS_LIST_URL, () => HttpResponse.json(RUNS_PAGE)));

    const runsPage = await fetchRunsPage(BENCHMARK_CATEGORIES[0], PAGE_3);

    expect(runsPage).toEqual(RUNS_PAGE);
  });

  test('asks the runs list for the category and the page', async () => {
    let requestedSearch = '';
    server.use(
      http.get(RUNS_LIST_URL, ({ request }) => {
        requestedSearch = new URL(request.url).search;
        return HttpResponse.json(RUNS_PAGE);
      }),
    );

    await fetchRunsPage(BENCHMARK_CATEGORIES[0], PAGE_3);

    expect(requestedSearch).toBe('?category=coverage&page=3');
  });

  test('throws with the status when the runs list fails', async () => {
    server.use(
      http.get(
        RUNS_LIST_URL,
        () => new HttpResponse(null, { status: HTTP_INTERNAL_SERVER_ERROR }),
      ),
    );

    await expect(
      fetchRunsPage(BENCHMARK_CATEGORIES[0], PAGE_3),
    ).rejects.toThrow(new Error('The Runs failed to load (HTTP 500).'));
  });
});
