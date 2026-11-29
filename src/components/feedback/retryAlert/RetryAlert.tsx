import type { ReactNode } from 'react';

export function RetryAlert({
  retryButtonId,
  message,
  onRetry,
}: {
  retryButtonId: string;
  message: string;
  onRetry: () => void;
}): ReactNode {
  return (
    <div
      role="alert"
      className="flex items-center gap-4 rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      <span>{message}</span>
      <button
        id={retryButtonId}
        type="button"
        onClick={onRetry}
        className="rounded border border-red-300 px-3 py-1 font-medium hover:bg-red-100">
        Retry
      </button>
    </div>
  );
}
