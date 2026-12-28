import 'server-only';

import type { PutCommandOptions } from '@vercel/blob';

import { promisify } from 'node:util';
import { gzip } from 'node:zlib';

import { put } from '@vercel/blob';

const GZIP_PUT_OPTIONS: PutCommandOptions = {
  access: 'private',
  contentType: 'application/gzip',
  addRandomSuffix: false,
  allowOverwrite: true,
};

export async function storeGzippedJson(
  pathname: string,
  record: unknown,
): Promise<void> {
  await put(
    pathname,
    await asyncGzip(JSON.stringify(record)),
    GZIP_PUT_OPTIONS,
  );
}

const asyncGzip = promisify(gzip);
