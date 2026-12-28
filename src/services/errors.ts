import type { SerializedError } from 'src/services/types';

import { isRecord } from 'src/helpers/mod';

export function buildSerializedError(
  error: unknown,
  depth = 1,
): SerializedError {
  if (!isRecord(error)) {
    return {
      name: null,
      message: String(error),
      code: null,
      status: null,
      type: null,
    };
  }
  const { response: errorResponse } = error;
  const shouldKeepCause = depth > 0 && error.cause !== undefined;
  return {
    name: typeof error.name === 'string' ? error.name : null,
    message: typeof error.message === 'string' ? error.message : null,
    code:
      typeof error.code === 'string' || typeof error.code === 'number'
        ? error.code
        : null,
    status: typeof error.status === 'number' ? error.status : null,
    type: typeof error.type === 'string' ? error.type : null,
    ...(error.metadata !== undefined && {
      metadata: buildStorableCopy(error.metadata),
    }),
    ...(isRecord(errorResponse) && {
      response: {
        status:
          typeof errorResponse.status === 'number'
            ? errorResponse.status
            : null,
        data: buildStorableCopy(errorResponse.data),
      },
    }),
    ...(shouldKeepCause && {
      cause: buildSerializedError(error.cause, depth - 1),
    }),
  };
}

function buildStorableCopy(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value
      .filter((item) => typeof item !== 'function')
      .map(buildStorableCopy);
  }
  if (!isRecord(value)) {
    return value;
  }
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, item]) => typeof item !== 'function')
      .map(([name, item]) => [name, buildStorableCopy(item)]),
  );
}
