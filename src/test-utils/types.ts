export type BlobPut = {
  pathname: string;
  access: string | null;
  authorization: string | null;
  storeId: string | null;
  body: Buffer;
};
