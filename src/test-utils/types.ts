export type BlobPut = {
  pathname: string;
  access: string | null;
  authorization: string | null;
  storeId: string | null;
  body: Buffer;
};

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
