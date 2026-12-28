import type { BridgeLimitMetadata } from '@rango-dev/sdk';

import { SdkError } from '@rango-dev/sdk';
import { describe, expect, test } from 'vitest';

import { HTTP_TOO_MANY_REQUESTS } from 'src/constants/mod';
import { buildSerializedError } from 'src/services/errors';

const RANGO_API_KEY = 'test-rango-api-key';
const DIRECT_CAUSE_DEPTHS: ReadonlyArray<[string, number | undefined]> = [
  ['no depth given', undefined],
  ['depth 1', 1],
];

const BRIDGE_LIMIT_SWAP: BridgeLimitMetadata['swap'] = {
  swapperId: 'TestBridge',
  swapperLogo: 'https://rango.test/bridge.png',
  swapperType: 'BRIDGE',
  swapChainType: 'INTER_CHAIN',
  from: {
    blockchain: 'ETH',
    address: null,
    symbol: 'ETH',
    logo: '',
    blockchainLogo: '',
    decimals: 18,
    usdPrice: 1,
  },
  to: {
    blockchain: 'BSC',
    address: '0x1',
    symbol: 'TSLA',
    logo: '',
    blockchainLogo: '',
    decimals: 18,
    usdPrice: null,
  },
  toAmount: '1',
  fromAmount: '5000',
  fromAmountMaxValue: '1000',
  fromAmountMinValue: null,
  fromAmountPrecision: null,
  fromAmountRestrictionType: 'EXCLUSIVE',
  routes: null,
  internalSwaps: null,
  fee: [],
  estimatedTimeInSeconds: 30,
  timeStat: null,
  includesDestinationTx: false,
  maxRequiredSign: 1,
  recommendedSlippage: { error: false, slippage: '1' },
  warnings: [],
};

class CodedError extends Error {
  override readonly name = 'CodedError';
  readonly code: string;
  readonly status: number;

  constructor(message: string, code: string, status: number, cause?: unknown) {
    super(message, { cause });
    this.code = code;
    this.status = status;
  }
}

function buildAxiosShapedError({
  message,
  responseData,
  cause,
}: {
  message: string;
  responseData: unknown;
  cause?: unknown;
}): Error {
  const config = {
    url: 'https://api.rango.exchange/routing/bests',
    headers: { 'x-api-key': RANGO_API_KEY },
    params: { apiKey: RANGO_API_KEY },
    transformRequest: [(body: unknown): unknown => body],
  };
  return Object.assign(new Error(message, { cause }), {
    name: 'AxiosError',
    code: 'ERR_BAD_REQUEST',
    status: HTTP_TOO_MANY_REQUESTS,
    isAxiosError: true,
    config,
    request: { method: 'POST', path: `/routing/bests?apiKey=${RANGO_API_KEY}` },
    response: {
      status: HTTP_TOO_MANY_REQUESTS,
      statusText: 'Too Many Requests',
      headers: {
        'Retry-After': '30',
        'x-request-id': 'request-1',
        'x-api-key': RANGO_API_KEY,
      },
      config,
      request: { method: 'POST' },
      data: responseData,
    },
    toJSON: (): object => ({ config }),
  });
}

describe('serialized error', () => {
  test('keeps only the name, message, code and status of the error at depth 0', () => {
    const cause = new CodedError('socket hang up', 'ECONNRESET', 0);
    const error = new CodedError(
      'quote failed',
      'ERR_BAD_RESPONSE',
      HTTP_TOO_MANY_REQUESTS,
      cause,
    );

    const serializedError = buildSerializedError(error, 0);

    expect(serializedError).toEqual({
      name: 'CodedError',
      message: 'quote failed',
      code: 'ERR_BAD_RESPONSE',
      status: HTTP_TOO_MANY_REQUESTS,
      type: null,
    });
  });

  test.each(DIRECT_CAUSE_DEPTHS)(
    'keeps the direct cause and nothing below it with %s',
    (_label, depth) => {
      const rootCause = new CodedError('dns lookup failed', 'ENOTFOUND', 0);
      const cause = new CodedError(
        'socket hang up',
        'ECONNRESET',
        0,
        rootCause,
      );
      const error = new CodedError(
        'quote failed',
        'ERR_BAD_RESPONSE',
        HTTP_TOO_MANY_REQUESTS,
        cause,
      );

      const serializedError = buildSerializedError(error, depth);

      expect(serializedError).toEqual({
        name: 'CodedError',
        message: 'quote failed',
        code: 'ERR_BAD_RESPONSE',
        status: HTTP_TOO_MANY_REQUESTS,
        type: null,
        cause: {
          name: 'CodedError',
          message: 'socket hang up',
          code: 'ECONNRESET',
          status: 0,
          type: null,
        },
      });
    },
  );

  test('follows the cause down exactly 2 levels at depth 2 on a chain of 4 errors', () => {
    const lowestCause = new CodedError('route not found', 'ENOENT', 0);
    const rootCause = new CodedError(
      'dns lookup failed',
      'ENOTFOUND',
      0,
      lowestCause,
    );
    const cause = new CodedError('socket hang up', 'ECONNRESET', 0, rootCause);
    const error = new CodedError(
      'quote failed',
      'ERR_BAD_RESPONSE',
      HTTP_TOO_MANY_REQUESTS,
      cause,
    );

    const serializedError = buildSerializedError(error, 2);

    expect(serializedError).toEqual({
      name: 'CodedError',
      message: 'quote failed',
      code: 'ERR_BAD_RESPONSE',
      status: HTTP_TOO_MANY_REQUESTS,
      type: null,
      cause: {
        name: 'CodedError',
        message: 'socket hang up',
        code: 'ECONNRESET',
        status: 0,
        type: null,
        cause: {
          name: 'CodedError',
          message: 'dns lookup failed',
          code: 'ENOTFOUND',
          status: 0,
          type: null,
        },
      },
    });
  });

  test('keeps the response status and data, and no response headers, of an AxiosError-shaped error', () => {
    const error = buildAxiosShapedError({
      message: 'Request failed with status code 429',
      responseData: { error: 'Too many requests', traceId: null },
    });

    const serializedError = buildSerializedError(error, 0);

    expect(serializedError).toEqual({
      name: 'AxiosError',
      message: 'Request failed with status code 429',
      code: 'ERR_BAD_REQUEST',
      status: HTTP_TOO_MANY_REQUESTS,
      type: null,
      response: {
        status: HTTP_TOO_MANY_REQUESTS,
        data: { error: 'Too many requests', traceId: null },
      },
    });
  });

  test('drops the request config, request objects and functions from the error, its response data and its kept cause', () => {
    const cause = buildAxiosShapedError({
      message: 'upstream failed',
      responseData: { routes: [{ retry: (): null => null, id: 'route-1' }] },
    });
    const error = buildAxiosShapedError({
      message: 'quote failed',
      responseData: { error: 'Too many requests', onRetry: (): null => null },
      cause,
    });

    const serializedError = buildSerializedError(error, 1);

    expect(serializedError).toEqual({
      name: 'AxiosError',
      message: 'quote failed',
      code: 'ERR_BAD_REQUEST',
      status: HTTP_TOO_MANY_REQUESTS,
      type: null,
      response: {
        status: HTTP_TOO_MANY_REQUESTS,
        data: { error: 'Too many requests' },
      },
      cause: {
        name: 'AxiosError',
        message: 'upstream failed',
        code: 'ERR_BAD_REQUEST',
        status: HTTP_TOO_MANY_REQUESTS,
        type: null,
        response: {
          status: HTTP_TOO_MANY_REQUESTS,
          data: { routes: [{ id: 'route-1' }] },
        },
      },
    });
  });

  test('keeps the type and the whole metadata, swap included, of a BRIDGE_LIMIT SdkError', () => {
    const metadata: BridgeLimitMetadata = {
      swap: BRIDGE_LIMIT_SWAP,
      limit: 'MAX',
      limitValue: '1000',
      exclusive: true,
    };
    const error = new SdkError('BRIDGE_LIMIT', 'amount above bridge limit', {
      metadata,
    });

    const serializedError = buildSerializedError(error);

    expect(serializedError).toEqual({
      name: 'SdkError',
      message: 'amount above bridge limit',
      code: null,
      status: null,
      type: 'BRIDGE_LIMIT',
      metadata,
    });
  });

  test('keeps the type, and no metadata, of a TOO_MANY_REQUESTS SdkError with an AxiosError-shaped cause', () => {
    const cause = buildAxiosShapedError({
      message: 'Request failed with status code 429',
      responseData: { error: 'Too many requests' },
    });
    const error = new SdkError('TOO_MANY_REQUESTS', 'rate limited', { cause });

    const serializedError = buildSerializedError(error);

    expect(serializedError).toEqual({
      name: 'SdkError',
      message: 'rate limited',
      code: null,
      status: null,
      type: 'TOO_MANY_REQUESTS',
      cause: {
        name: 'AxiosError',
        message: 'Request failed with status code 429',
        code: 'ERR_BAD_REQUEST',
        status: HTTP_TOO_MANY_REQUESTS,
        type: null,
        response: {
          status: HTTP_TOO_MANY_REQUESTS,
          data: { error: 'Too many requests' },
        },
      },
    });
    expect(serializedError).not.toHaveProperty('metadata');
  });

  test('gives a thrown value that is not an object no type', () => {
    const serializedError = buildSerializedError('socket hang up');

    expect(serializedError).toEqual({
      name: null,
      message: 'socket hang up',
      code: null,
      status: null,
      type: null,
    });
  });
});
