import { afterEach, describe, expect, test, vi } from 'vitest';

import { TEST_DATABASE_URL } from 'src/test-utils/mod';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('getDatabase', () => {
  test('returns the same client on every call', async () => {
    vi.stubEnv('DATABASE_URL', TEST_DATABASE_URL);
    vi.resetModules();
    const { getDatabase } = await import('src/services/database/mod');

    const firstDatabase = getDatabase();
    const secondDatabase = getDatabase();

    expect(secondDatabase).toBe(firstDatabase);
  });

  test('throws on the call, not on import, when DATABASE_URL is not set', async () => {
    vi.stubEnv('DATABASE_URL', undefined);
    vi.resetModules();

    const { getDatabase } = await import('src/services/database/mod');

    expect(() => getDatabase()).toThrow('DATABASE_URL is not set');
  });
});
