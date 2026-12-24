import { findRunsPage } from 'src/app/api/runs/_lib/helpers';
import {
  BENCHMARK_CATEGORIES,
  HTTP_BAD_REQUEST,
  PAGE_NUMBER_PATTERN,
} from 'src/constants/mod';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const categoryId = searchParams.get('category');
  const category = BENCHMARK_CATEGORIES.find(
    ({ id, isEnabled }) => isEnabled && id === categoryId,
  );
  if (!category) {
    return Response.json(
      { error: 'category must name an enabled Benchmark Category' },
      { status: HTTP_BAD_REQUEST },
    );
  }
  const pageText = searchParams.get('page') ?? '';
  if (!PAGE_NUMBER_PATTERN.test(pageText)) {
    return Response.json(
      { error: 'page must be a whole number from 1' },
      { status: HTTP_BAD_REQUEST },
    );
  }

  return Response.json(await findRunsPage(category, Number(pageText)));
}
