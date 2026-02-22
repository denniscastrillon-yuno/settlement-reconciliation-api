import { ReconciliationResult } from '../../entities/ReconciliationResult.js';
import { DiscrepancyType } from '../../value-objects/DiscrepancyType.js';

export interface ReconciliationRunData {
  id: string;
  startedAt: Date;
  completedAt?: Date;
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

export interface ReconciliationSummary {
  totalRuns: number;
  latestRun?: ReconciliationRunData;
  discrepancyCounts: Record<string, number>;
  discrepancyAmounts: Record<string, string>;
}

export interface DiscrepancyFilter {
  type?: DiscrepancyType;
  excludeTypes?: DiscrepancyType[];
  pspName?: string;
  reconciliationRunId?: string;
  page?: number;
  pageSize?: number;
  sortBy?: 'createdAt' | 'confidenceScore' | 'amountDifference';
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResults<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface IReconciliationRepository {
  createRun(run: ReconciliationRunData): Promise<ReconciliationRunData>;
  updateRun(id: string, data: Partial<ReconciliationRunData>): Promise<ReconciliationRunData>;
  saveResults(results: ReconciliationResult[]): Promise<number>;
  findRunById(id: string): Promise<ReconciliationRunData | null>;
  findResultsByRunId(runId: string): Promise<ReconciliationResult[]>;
  findDiscrepancies(filter: DiscrepancyFilter): Promise<PaginatedResults<ReconciliationResult>>;
  getSummary(): Promise<ReconciliationSummary>;
  findAllRuns(): Promise<ReconciliationRunData[]>;
}
