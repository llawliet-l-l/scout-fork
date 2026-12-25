import { join } from 'node:path';

import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { http, HttpResponse } from 'msw';

import { HTTP_BAD_REQUEST } from 'src/constants/mod';
import { server } from 'src/test-utils/server';

const NEON_SQL_ENDPOINT = 'https://api.eu-central-1.aws.neon.tech/sql';
const MIGRATIONS_FOLDER = join(process.cwd(), 'drizzle');
const POSTGRES_ERROR_FIELDS = [
  'code',
  'severity',
  'detail',
  'hint',
  'position',
  'schema',
  'table',
  'column',
  'constraint',
] as const;

type NeonQuery = { query: string; params: unknown[] };
type NeonRequestBody = NeonQuery | { queries: NeonQuery[] };
type NeonQueryResult = {
  command: string;
  rowCount: number;
  fields: { name: string; dataTypeID: number }[];
  rows: unknown[][];
};
type TextParsers = Record<number, (value: string) => string>;

async function findTextParsers(pglite: PGlite): Promise<TextParsers> {
  const { rows } = await pglite.query<{ oid: number }>(
    'select oid from pg_type',
  );

  return Object.fromEntries(
    rows.map(({ oid }) => [oid, (value: string) => value]),
  );
}

async function runNeonQuery(
  pglite: Pick<PGlite, 'query'>,
  neonQuery: NeonQuery,
  parsers: TextParsers,
): Promise<NeonQueryResult> {
  const { query, params } = neonQuery;
  const pgliteResult = await pglite.query<unknown[]>(query, params, {
    rowMode: 'array',
    parsers,
  });

  return {
    command: query.trim().split(/\s+/)[0]?.toUpperCase() ?? '',
    rowCount: pgliteResult.affectedRows ?? pgliteResult.rows.length,
    fields: pgliteResult.fields,
    rows: pgliteResult.rows,
  };
}

function buildNeonError(error: unknown): Record<string, unknown> {
  const fields = (error instanceof Object ? error : {}) as Record<
    string,
    unknown
  >;

  return Object.fromEntries([
    ['message', error instanceof Error ? error.message : String(error)],
    ...POSTGRES_ERROR_FIELDS.filter((field) => field in fields).map((field) => [
      field,
      fields[field],
    ]),
  ]);
}

export async function startTestDatabase(): Promise<PGlite> {
  const pglite = new PGlite();
  await migrate(drizzle({ client: pglite }), {
    migrationsFolder: MIGRATIONS_FOLDER,
  });
  const parsers = await findTextParsers(pglite);

  server.use(
    http.post(NEON_SQL_ENDPOINT, async ({ request }) => {
      const neonRequestBody = (await request.json()) as NeonRequestBody;

      try {
        if ('queries' in neonRequestBody) {
          const queryResults = await pglite.transaction(async (transaction) => {
            const batch: NeonQueryResult[] = [];
            for (const query of neonRequestBody.queries) {
              batch.push(await runNeonQuery(transaction, query, parsers));
            }
            return batch;
          });
          return HttpResponse.json({ results: queryResults });
        }

        return HttpResponse.json(
          await runNeonQuery(pglite, neonRequestBody, parsers),
        );
      } catch (error) {
        return HttpResponse.json(buildNeonError(error), {
          status: HTTP_BAD_REQUEST,
        });
      }
    }),
  );

  return pglite;
}
