export interface ReconciliationResultDTO {
  id: string;
  reconciliationRunId: string;
  transactionId?: string;
  settlementId?: string;
  discrepancyType: string;
  confidenceScore: number;
  expectedAmount?: string;
  actualAmount?: string;
  amountDifference?: string;
  currency?: string;
  notes?: string;
  createdAt: string;
}

export interface ReconciliationRunDTO {
  id: string;
  startedAt: string;
  completedAt?: string;
  status: string;
  transactionsProcessed: number;
  settlementsProcessed: number;
  matchedCount: number;
  missingCount: number;
  delayedCount: number;
  mismatchedCount: number;
  orphanedCount: number;
  totalDiscrepancyAmount?: string;
}

export interface ReconciliationSummaryDTO {
  totalRuns: number;
  latestRun?: ReconciliationRunDTO;
  discrepancyCounts: Record<string, number>;
  discrepancyAmounts: Record<string, string>;
}
