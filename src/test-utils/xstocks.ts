import type { XStocksAsset } from 'src/test-utils/types';

import { http, HttpResponse } from 'msw';

import { server } from 'src/test-utils/server';

const XSTOCKS_ASSETS_URL = 'https://api.xstocks.fi/api/v2/public/assets';

type XStocksAssetsRequest = {
  page: string | null;
  pageSize: string | null;
};

export function serveXStocksStockList(
  pages: ReadonlyArray<ReadonlyArray<XStocksAsset>>,
): XStocksAssetsRequest[] {
  const requests: XStocksAssetsRequest[] = [];
  server.use(
    http.get(XSTOCKS_ASSETS_URL, ({ request }) => {
      const { searchParams } = new URL(request.url);
      requests.push({
        page: searchParams.get('page'),
        pageSize: searchParams.get('pageSize'),
      });
      const pageIndex = Number(searchParams.get('page') ?? '0');

      return HttpResponse.json({
        nodes: pages[pageIndex] ?? [],
        page: {
          currentPage: pageIndex,
          hasNextPage: pageIndex < pages.length - 1,
        },
      });
    }),
  );

  return requests;
}
