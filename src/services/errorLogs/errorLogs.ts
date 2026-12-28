import 'server-only';

import type { MessageMetadata } from '@vercel/queue';
import type {
  ErrorLogEntry,
  ErrorLogRequest,
} from 'src/services/errorLogs/types';

import axios, { isAxiosError } from 'axios';

import { getRunDate, isRecord } from 'src/helpers/mod';
import { storeGzippedJson } from 'src/services/blobStorage/mod';
import { buildSerializedError } from 'src/services/mod';

export function buildErrorLoggedHandler<
  Message extends { scheduledAt: string },
>(
  options: { topic: string; getLogName: (message: Message) => string },
  handler: (message: Message, metadata: MessageMetadata) => Promise<void>,
): (message: Message, metadata: MessageMetadata) => Promise<void> {
  return async (message, metadata) => {
    try {
      await handler(message, metadata);
    } catch (error) {
      const { topic, getLogName } = options;
      await storeErrorLogs(
        buildErrorLogPathname(topic, message.scheduledAt, getLogName(message)),
        [
          buildErrorLogEntry(error, {
            endpoint: `/api/queues/${topic}`,
            requestPayload: message,
          }),
        ],
      );
      throw error;
    }
  };
}

export function buildErrorLogPathname(
  topic: string,
  scheduledAt: string,
  logName: string,
): string {
  return `errors/${topic}/${getRunDate(scheduledAt)}/${logName}.json.gz`;
}

export async function storeErrorLogs(
  pathname: string,
  entries: ErrorLogEntry[],
): Promise<void> {
  try {
    await storeGzippedJson(pathname, entries);
  } catch (error) {
    console.error(`Failed to store the error logs at ${pathname}`, error);
  }
}

export function buildErrorLogEntry(
  error: unknown,
  fallback: ErrorLogRequest,
  failedAt = new Date(),
): ErrorLogEntry {
  const { endpoint, requestPayload } = getAxiosRequest(error) ?? fallback;

  return {
    endpoint,
    request_payload: requestPayload,
    failed_at: failedAt.toISOString(),
    error: buildSerializedError(error),
  };
}

function getAxiosRequest(error: unknown): ErrorLogRequest | undefined {
  const config = [error, isRecord(error) ? error.cause : undefined].find(
    (candidate) => isAxiosError(candidate),
  )?.config;
  if (!config) {
    return undefined;
  }

  return {
    endpoint: axios.getUri({ baseURL: config.baseURL, url: config.url }),
    requestPayload: getParsedJson(config.data ?? config.params ?? null),
  };
}

function getParsedJson(payload: unknown): unknown {
  if (typeof payload !== 'string') {
    return payload;
  }
  try {
    return JSON.parse(payload);
  } catch {
    return payload;
  }
}
