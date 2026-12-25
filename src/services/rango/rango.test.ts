import type * as Rango from 'src/services/rango/rango';

import { http, HttpResponse } from 'msw';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { HTTP_INTERNAL_SERVER_ERROR } from 'src/constants/mod';
import { server, TEST_RANGO_API_BASE_URL } from 'src/test-utils/mod';

const RANGO_API_KEY = 'test-rango-api-key';
const RANGO_METADATA_URL = `${TEST_RANGO_API_BASE_URL}/meta/compact`;

let rango: typeof Rango;

beforeAll(() => {
  vi.stubEnv('RANGO_API_KEY', RANGO_API_KEY);
  vi.stubEnv('RANGO_API_BASE_URL', TEST_RANGO_API_BASE_URL);
});

afterAll(() => {
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  vi.resetModules();
  rango = await import('src/services/rango/rango');
});

describe('the Rango metadata request', () => {
  test('fails without the API key on an HTTP error', async () => {
    server.use(
      http.get(RANGO_METADATA_URL, () =>
        HttpResponse.json({}, { status: HTTP_INTERNAL_SERVER_ERROR }),
      ),
    );

    const error: unknown = await rango
      .getLegacyRangoClient()
      .getAllMetadata()
      .catch((rejection: unknown) => rejection);

    expect(error).toBeInstanceOf(Error);
    expect(
      JSON.stringify(error, Object.getOwnPropertyNames(error)),
    ).not.toContain(RANGO_API_KEY);
  });

  test('fails without the API key when no answer arrives', async () => {
    server.use(http.get(RANGO_METADATA_URL, () => HttpResponse.error()));

    const error: unknown = await rango
      .getLegacyRangoClient()
      .getAllMetadata()
      .catch((rejection: unknown) => rejection);

    expect(error).toBeInstanceOf(Error);
    expect(
      JSON.stringify(error, Object.getOwnPropertyNames(error)),
    ).not.toContain(RANGO_API_KEY);
  });
});

describe('the legacy Rango client', () => {
  test('needs the API key only when called', async () => {
    vi.stubEnv('RANGO_API_KEY', undefined);
    vi.resetModules();
    const rangoWithoutKey = await import('src/services/rango/rango');

    expect(() => rangoWithoutKey.getLegacyRangoClient()).toThrow(
      'RANGO_API_KEY is not set',
    );
    vi.stubEnv('RANGO_API_KEY', RANGO_API_KEY);
  });
});
