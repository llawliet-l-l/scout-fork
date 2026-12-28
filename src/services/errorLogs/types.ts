import type { SerializedError } from 'src/services/mod';

export type ErrorLogRequest = {
  endpoint: string;
  requestPayload: unknown;
};

export type ErrorLogEntry = {
  endpoint: string;
  request_payload: unknown;
  failed_at: string;
  error: SerializedError;
};
