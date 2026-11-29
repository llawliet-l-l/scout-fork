import { findRunStockTokensOrNull } from 'src/app/api/runs/[runId]/stock-tokens/_lib/helpers';
import { HTTP_NOT_FOUND } from 'src/constants/mod';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: RouteContext<'/api/runs/[runId]/stock-tokens'>,
): Promise<Response> {
  const { runId } = await context.params;
  const runStockTokens = await findRunStockTokensOrNull(runId);
  if (!runStockTokens) {
    return Response.json(
      { error: 'No coverage Run has this id' },
      { status: HTTP_NOT_FOUND },
    );
  }

  return Response.json(runStockTokens);
}
