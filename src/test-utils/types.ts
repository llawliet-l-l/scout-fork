import type { HttpResponseResolver } from 'msw';
import type { run } from 'src/services/database/mod';

export type BlobPut = {
  pathname: string;
  access: string | null;
  authorization: string | null;
  storeId: string | null;
  body: Buffer;
};

export type BStocksAsset = {
  assetCode: string;
  assetName: string;
  uq: string;
  caList: BStocksDeployment[];
};

type BStocksDeployment = {
  network: string;
  ca: string;
};

export type QueueMessage = {
  payload: unknown;
};

export type BestRoutesAsset = {
  blockchain: string;
  symbol: string;
  address: string | null;
};

export type BestRoutesRequest = {
  apiKey: string | null;
  body: unknown;
  from: BestRoutesAsset;
  to: BestRoutesAsset;
  amount: string;
};

export type BestRoutesResolver = (
  request: BestRoutesRequest,
) => ReturnType<HttpResponseResolver> | Promise<Response>;

export type StoredRun = typeof run.$inferSelect;

export type XStocksDeployment = {
  address: string;
  network: string;
  chainId: number | null;
};

export type XStocksAsset = {
  id: string;
  name: string;
  symbol: string;
  deployments: XStocksDeployment[];
};
