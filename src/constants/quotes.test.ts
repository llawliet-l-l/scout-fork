import { describe, expect, test } from 'vitest';

import { QUOTE_CONFIG } from 'src/constants/quotes';

import vercelConfig from '../../vercel.json';

const QUOTES_TOKEN_FUNCTION = 'src/app/api/queues/quotes-token/route.ts';
const QUOTES_TOKEN_TOPIC = 'quotes-token';
const QUOTES_TOKEN_MAX_CONCURRENCY = 2;

describe('the quote config', () => {
  test('allows as many quotes-token messages at once as the quotes-token trigger in the deployment config', () => {
    const quotesTokenTrigger = vercelConfig.functions[
      QUOTES_TOKEN_FUNCTION
    ].experimentalTriggers.find(
      (trigger) => trigger.topic === QUOTES_TOKEN_TOPIC,
    );

    expect(QUOTE_CONFIG.queueMaxConcurrency).toBe(
      quotesTokenTrigger?.maxConcurrency,
    );
  });

  test('handles two quotes-token messages at a time', () => {
    expect(QUOTE_CONFIG.queueMaxConcurrency).toBe(QUOTES_TOKEN_MAX_CONCURRENCY);
  });
});
