import { vi } from 'vitest';

const FAKE_CLOCK_STEP_MS = 50;

export async function runOnFakeClock<Result>(
  task: () => Promise<Result>,
): Promise<Result> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  try {
    let isSettled = false;
    const running = task();
    running.then(
      () => {
        isSettled = true;
      },
      () => {
        isSettled = true;
      },
    );
    await runFakeClockUntil(() => isSettled);

    return await running;
  } finally {
    vi.useRealTimers();
  }
}

async function runFakeClockUntil(isDone: () => boolean): Promise<void> {
  while (!isDone()) {
    await vi.advanceTimersByTimeAsync(FAKE_CLOCK_STEP_MS);
    await new Promise<void>((resolve) => {
      setImmediate(resolve);
    });
  }
}
