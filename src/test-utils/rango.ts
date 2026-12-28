import type {
  BestRoutesAsset,
  BestRoutesRequest,
  BestRoutesResolver,
} from 'src/test-utils/types';

import { http, HttpResponse } from 'msw';

import { HTTP_TOO_MANY_REQUESTS } from 'src/constants/mod';
import { BEST_ROUTES_URL } from 'src/test-utils/constants';
import { server } from 'src/test-utils/server';

type BestRoutesBody = {
  from: BestRoutesAsset;
  to: BestRoutesAsset;
  amount: string;
};

function buildSwap(from: BestRoutesAsset, to: BestRoutesAsset, amount: string) {
  return {
    from: { ...from, usdPrice: 1 },
    to: { ...to, usdPrice: 1 },
    fromAmount: amount,
    fromAmountMinValue: null,
    fromAmountMaxValue: null,
    fromAmountRestrictionType: null,
    toAmount: '1',
    fee: [
      {
        name: 'Swapper Fee',
        expenseType: 'DECREASE_FROM_OUTPUT',
        asset: from,
        amount: '0.2',
        price: 2,
      },
      {
        name: 'Rango Fee',
        expenseType: 'DECREASE_FROM_OUTPUT',
        asset: from,
        amount: '0.15',
        price: 1,
      },
    ],
    estimatedTimeInSeconds: 30,
    recommendedSlippage: { error: false, slippage: '1' },
  };
}

type BestRouteResult = {
  requestId: string;
  quote: 'route' | 'no_route';
};

export function buildBestRoutesBody(
  request: BestRoutesBody,
  routeId: string,
  results: ReadonlyArray<BestRouteResult>,
) {
  return {
    to: request.to,
    requestAmount: request.amount,
    routeId,
    results: results.map(({ requestId, quote }) => ({
      requestId,
      resultType: 'OK',
      swaps:
        quote === 'route'
          ? [buildSwap(request.from, request.to, request.amount)]
          : [],
      scores: [],
      tags: [],
    })),
    diagnosisMessages: [],
    error: null,
  };
}

function isBestRoutesBody(value: unknown): value is BestRoutesBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    'from' in value &&
    'to' in value &&
    'amount' in value &&
    typeof value.amount === 'string'
  );
}

export function serveBestRoutes(
  resolveAnswer: BestRoutesResolver = serveRoute,
): BestRoutesRequest[] {
  const requests: BestRoutesRequest[] = [];

  server.use(
    http.post(BEST_ROUTES_URL, async ({ request }) => {
      const bestRoutesBody: unknown = await request.json();
      if (!isBestRoutesBody(bestRoutesBody)) {
        throw new Error('Unexpected best-routes body');
      }
      const bestRoutesRequest: BestRoutesRequest = {
        apiKey: new URL(request.url).searchParams.get('apiKey'),
        body: bestRoutesBody,
        from: bestRoutesBody.from,
        to: bestRoutesBody.to,
        amount: bestRoutesBody.amount,
      };
      requests.push(bestRoutesRequest);

      return resolveAnswer(bestRoutesRequest);
    }),
  );

  return requests;
}

export function serveQuotes(
  quotes: ReadonlyArray<'route' | 'no_route'>,
): BestRoutesResolver {
  return (request) => {
    const destination = request.to.address ?? '';

    return HttpResponse.json(
      buildBestRoutesBody(
        request,
        `route-${destination}`,
        quotes.map((quote, index) => ({
          requestId: `request-${destination}-${index}`,
          quote,
        })),
      ),
    );
  };
}

export const serveRoute = serveQuotes(['route']);

export const serveRateLimited: BestRoutesResolver = () =>
  HttpResponse.json(
    { message: 'Too many requests' },
    {
      status: HTTP_TOO_MANY_REQUESTS,
      headers: { 'X-RateLimit-Remaining': '0' },
    },
  );
