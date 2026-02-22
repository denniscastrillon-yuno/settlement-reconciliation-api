import { IReconciliationRepository } from '../../domain/interfaces/repositories/IReconciliationRepository.js';
import { ReconciliationSummaryDTO } from '../dto/ReconciliationResultDTO.js';

export class GetReconciliationSummaryUseCase {
  constructor(private reconciliationRepository: IReconciliationRepository) {}

  async execute(): Promise<ReconciliationSummaryDTO> {
    const summary = await this.reconciliationRepository.getSummary();

    return {
      totalRuns: summary.totalRuns,
      latestRun: summary.latestRun
        ? {
            id: summary.latestRun.id,
            startedAt: summary.latestRun.startedAt.toISOString(),
            completedAt: summary.latestRun.completedAt?.toISOString(),
            status: summary.latestRun.status,
            transactionsProcessed: summary.latestRun.transactionsProcessed,
            settlementsProcessed: summary.latestRun.settlementsProcessed,
            matchedCount: summary.latestRun.matchedCount,
            missingCount: summary.latestRun.missingCount,
            delayedCount: summary.latestRun.delayedCount,
            mismatchedCount: summary.latestRun.mismatchedCount,
            orphanedCount: summary.latestRun.orphanedCount,
            totalDiscrepancyAmount: summary.latestRun.totalDiscrepancyAmount,
          }
        : undefined,
      discrepancyCounts: summary.discrepancyCounts,
      discrepancyAmounts: summary.discrepancyAmounts,
    };
  }
}
