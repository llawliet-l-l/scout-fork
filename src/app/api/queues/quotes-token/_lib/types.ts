import type { TestCase } from 'src/services/quotesRuns/mod';
import type { QuotesAttempt } from 'src/services/rango/mod';

export type TestCaseQuote = {
  testCase: TestCase;
  attempt: QuotesAttempt;
};
