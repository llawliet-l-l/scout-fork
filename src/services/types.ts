export type SerializedError = {
  name: string | null;
  message: string | null;
  code: string | number | null;
  status: number | null;
  type: string | null;
  metadata?: unknown;
  response?: {
    status: number | null;
    data: unknown;
  };
  cause?: SerializedError;
};
