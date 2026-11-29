import type { BenchmarkCategory } from 'src/constants/mod';
import type { RunsPage } from 'src/types/mod';

import { isAxiosError } from 'axios';

import {
  CATEGORY_PARAM,
  PAGE_PARAM,
  RUNS_LIST_PATHNAME,
} from 'src/constants/mod';
import { httpClient } from 'src/services/httpClient/mod';

export async function fetchRunsPage(
  category: BenchmarkCategory,
  page: number,
): Promise<RunsPage> {
  try {
    const { data } = await httpClient.get<RunsPage>(RUNS_LIST_PATHNAME, {
      params: { [CATEGORY_PARAM]: category.id, [PAGE_PARAM]: page },
    });

    return data;
  } catch (error) {
    if (isAxiosError(error) && error.response) {
      throw new Error(
        `The Runs failed to load (HTTP ${error.response.status}).`,
      );
    }
    throw error;
  }
}
