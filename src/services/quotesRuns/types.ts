export type TestCaseKey = {
  sourceBlockchain: string;
  sourceAddress: string | null;
  destinationBlockchain: string;
  destinationAddress: string;
};

export type TestCase = TestCaseKey & {
  sourceSymbol: string;
  destinationSymbol: string;
  amount: string;
};

export type QuotesTokenMessage = {
  quotesRunId: string;
  scheduledAt: string;
  chunkIndex: number;
  testCases: TestCase[];
};
