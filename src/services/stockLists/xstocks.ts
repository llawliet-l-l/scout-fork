import 'server-only';

import type { IssuerStockToken } from 'src/helpers/mod';

import { isRecord, tryGetRangoChain } from 'src/helpers/mod';
import { httpClient } from 'src/services/httpClient/mod';

const XSTOCKS_ASSETS_URL = 'https://api.xstocks.fi/api/v2/public/assets';
const XSTOCKS_PAGE_SIZE = 100;

type XStocksAsset = {
  id: string;
  symbol: string;
  deployments: { address: string; network: string }[];
};

type XStocksAssetsPage = {
  nodes: XStocksAsset[];
  page: { hasNextPage: boolean };
};

export async function fetchXStocksStockList(): Promise<XStocksAssetsPage[]> {
  const pages: XStocksAssetsPage[] = [];
  let pageIndex = 0;
  while (true) {
    const assetsPage = await fetchXStocksAssetsPage(pageIndex);
    if (!isXStocksAssetsPage(assetsPage)) {
      throw new Error(
        `xStocks assets page ${pageIndex} has an unexpected shape`,
      );
    }
    pages.push(assetsPage);
    if (!assetsPage.page.hasNextPage) {
      break;
    }
    pageIndex += 1;
  }

  return pages;
}

async function fetchXStocksAssetsPage(pageIndex: number): Promise<unknown> {
  const pageResponse = await httpClient.get<unknown>(XSTOCKS_ASSETS_URL, {
    params: { page: pageIndex, pageSize: XSTOCKS_PAGE_SIZE },
  });

  return pageResponse.data;
}

export function convertXStocksStockListToStockTokens(
  pages: XStocksAssetsPage[],
): IssuerStockToken[] {
  const assetById = new Map<string, XStocksAsset>();
  for (const asset of pages.flatMap((page) => page.nodes)) {
    if (!assetById.has(asset.id)) {
      assetById.set(asset.id, asset);
    }
  }

  return [...assetById.values()].flatMap((asset) =>
    asset.deployments.map((deployment) => ({
      stockIssuer: 'xstocks',
      assetId: asset.id,
      issuerSymbol: asset.symbol,
      ...tryGetRangoChain(deployment.network),
      address: deployment.address,
    })),
  );
}

function isXStocksAssetsPage(value: unknown): value is XStocksAssetsPage {
  return (
    isRecord(value) &&
    Array.isArray(value.nodes) &&
    value.nodes.every(isXStocksAsset) &&
    isRecord(value.page) &&
    typeof value.page.hasNextPage === 'boolean'
  );
}

function isXStocksAsset(value: unknown): value is XStocksAsset {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.symbol === 'string' &&
    Array.isArray(value.deployments) &&
    value.deployments.every(
      (deployment) =>
        isRecord(deployment) &&
        typeof deployment.address === 'string' &&
        typeof deployment.network === 'string',
    )
  );
}
