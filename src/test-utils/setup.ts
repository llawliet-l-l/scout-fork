import { afterAll, afterEach, beforeAll } from 'vitest';

import { server } from 'src/test-utils/server';
import {
  restoreUndiciDispatcher,
  startRoutingUndiciThroughMsw,
} from 'src/test-utils/undici';

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  startRoutingUndiciThroughMsw();
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  restoreUndiciDispatcher();
  server.close();
});
