import 'server-only';

import type { IssuerStockToken } from 'src/helpers/mod';

import { isRecord, tryGetRangoChain } from 'src/helpers/mod';
import { httpClient } from 'src/services/httpClient/mod';

const BSTOCKS_TOKENISED_ASSETS_URL =
  'https://www.binance.com/bapi/asset/v2/public/asset/asset/get-tokenised-asset';
const BAPI_SUCCESS_CODE = '000000';

type BStocksAsset = {
  assetCode: string;
  caList: [{ network: string; ca: string }];
};

export type BStocksStockListResponse = {
  code: string;
  message: string | null;
  messageDetail: string | null;
  data: BStocksAsset[];
  success: boolean;
};

export async function fetchBStocksStockList(): Promise<BStocksStockListResponse> {
  const rawStockList = await fetchRawBStocksStockList();
  const isBapiFailure =
    isRecord(rawStockList) && rawStockList.code !== BAPI_SUCCESS_CODE;
  if (isBapiFailure) {
    throw new Error(
      `bStocks tokenised-asset request failed with code ${String(rawStockList.code)}, message: ${String(rawStockList.message ?? null)}, messageDetail: ${String(rawStockList.messageDetail ?? null)}`,
    );
  }
  if (!isBStocksStockListResponse(rawStockList)) {
    throw new Error('bStocks tokenised-asset response has an unexpected shape');
  }

  return rawStockList;
}

async function fetchRawBStocksStockList(): Promise<unknown> {
  const stockListResponse = await httpClient.get<unknown>(
    BSTOCKS_TOKENISED_ASSETS_URL,
  );

  return stockListResponse.data;
}

export function convertBStocksStockListToStockTokens(
  response: BStocksStockListResponse,
): IssuerStockToken[] {
  return response.data.map((asset) => {
    const [deployment] = asset.caList;

    return {
      stockIssuer: 'bstocks',
      assetId: asset.assetCode,
      issuerSymbol: asset.assetCode,
      ...tryGetRangoChain(deployment.network),
      address: deployment.ca,
    };
  });
}

function isBStocksStockListResponse(
  value: unknown,
): value is BStocksStockListResponse {
  return (
    isRecord(value) &&
    typeof value.code === 'string' &&
    isStringOrNull(value.message) &&
    isStringOrNull(value.messageDetail) &&
    typeof value.success === 'boolean' &&
    Array.isArray(value.data) &&
    value.data.every(isBStocksAsset)
  );
}

function isStringOrNull(value: unknown): value is string | null {
  return typeof value === 'string' || value === null;
}

function isBStocksAsset(value: unknown): value is BStocksAsset {
  return (
    isRecord(value) &&
    typeof value.assetCode === 'string' &&
    Array.isArray(value.caList) &&
    value.caList.length === 1 &&
    isBStocksDeployment(value.caList[0])
  );
}

function isBStocksDeployment(
  value: unknown,
): value is BStocksAsset['caList'][0] {
  return (
    isRecord(value) &&
    typeof value.network === 'string' &&
    typeof value.ca === 'string'
  );
}
