import type { BlobPut } from 'src/test-utils/types';

import { gunzipSync } from 'node:zlib';

import { http, HttpResponse } from 'msw';
import { vi } from 'vitest';

import { TEST_OIDC_TOKEN, TEST_STORE_ID } from 'src/test-utils/constants';
import { server } from 'src/test-utils/server';

const BLOB_API_URL = 'https://vercel.com/api/blob/';
const BLOB_STORE_URL = `https://${TEST_STORE_ID}.private.blob.vercel-storage.com/`;

export function stubBlobCredentials(): void {
  vi.stubEnv('VERCEL_OIDC_TOKEN', TEST_OIDC_TOKEN);
  vi.stubEnv('BLOB_STORE_ID', `store_${TEST_STORE_ID}`);
}

export function serveBlobPuts(): BlobPut[] {
  const puts: BlobPut[] = [];

  server.use(
    http.put(BLOB_API_URL, async ({ request }) => {
      const pathname = new URL(request.url).searchParams.get('pathname') ?? '';
      puts.push({
        pathname,
        access: request.headers.get('x-vercel-blob-access'),
        authorization: request.headers.get('authorization'),
        storeId: request.headers.get('x-vercel-blob-store-id'),
        body: Buffer.from(await request.arrayBuffer()),
      });
      const url = `${BLOB_STORE_URL}${pathname}`;

      return HttpResponse.json({
        url,
        downloadUrl: `${url}?download=1`,
        pathname,
        contentType: request.headers.get('x-content-type'),
        contentDisposition: `attachment; filename="${pathname.split('/').pop()}"`,
        etag: `"etag-${puts.length}"`,
      });
    }),
  );

  return puts;
}

export function getGunzippedJson(put: BlobPut): unknown {
  return JSON.parse(gunzipSync(put.body).toString('utf8'));
}
