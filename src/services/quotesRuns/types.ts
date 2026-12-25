export type ListedStockToken = {
  blockchain: string;
  address: string;
  rangoSymbol: string;
};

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

export type SourceToken = {
  address: string | null;
  symbol: string;
  decimals: number;
  rangoPrice: number | null;
};

export type TestCasePlan = {
  testCases: TestCase[];
  unpricedNativeCoins: Array<{ blockchain: string; skippedCount: number }>;
};
