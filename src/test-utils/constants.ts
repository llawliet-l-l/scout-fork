export const TEST_STORE_ID = 'teststore';

const MILLISECONDS_PER_SECOND = 1_000;

export const TEST_OIDC_TOKEN = [
  { alg: 'none', typ: 'JWT' },
  {
    sub: 'scout',
    exp: Date.parse('2099-01-01T00:00:00.000Z') / MILLISECONDS_PER_SECOND,
  },
]
  .map((part) => Buffer.from(JSON.stringify(part)).toString('base64url'))
  .concat('signature')
  .join('.');

export const TEST_DATABASE_URL =
  'postgresql://scout:password@ep-test-database.eu-central-1.aws.neon.tech/scout';

export const TEST_RANGO_API_BASE_URL = 'https://rango.test';
export const BEST_ROUTES_URL = `${TEST_RANGO_API_BASE_URL}/routing/bests`;
