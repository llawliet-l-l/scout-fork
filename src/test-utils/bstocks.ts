import type { JsonBodyType } from 'msw';
import type { BStocksAsset } from 'src/test-utils/types';

import { http, HttpResponse } from 'msw';

import { server } from 'src/test-utils/server';

const BSTOCKS_TOKENISED_ASSETS_URL =
  'https://www.binance.com/bapi/asset/v2/public/asset/asset/get-tokenised-asset';

export function buildBStocksStockList(
  assets: ReadonlyArray<BStocksAsset>,
): JsonBodyType {
  return {
    code: '000000',
    message: null,
    messageDetail: null,
    data: assets,
    success: true,
  };
}

export function serveBStocksStockList(stockList: JsonBodyType): void {
  server.use(
    http.get(BSTOCKS_TOKENISED_ASSETS_URL, () => HttpResponse.json(stockList)),
  );
}
