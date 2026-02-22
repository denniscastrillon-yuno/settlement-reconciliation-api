import { v4 as uuidv4 } from 'uuid';
import { ITransactionRepository } from '../../domain/interfaces/repositories/ITransactionRepository.js';
import { ISettlementRepository } from '../../domain/interfaces/repositories/ISettlementRepository.js';
import { IReconciliationRepository, ReconciliationRunData } from '../../domain/interfaces/repositories/IReconciliationRepository.js';
import { MatchingEngine } from '../../domain/services/MatchingEngine.js';
import { DiscrepancyDetector } from '../../domain/services/DiscrepancyDetector.js';
import { FeeConfiguration } from '../../domain/services/FeeCalculator.js';
import { DiscrepancyType } from '../../domain/value-objects/DiscrepancyType.js';
import { Money } from '../../domain/value-objects/Money.js';
import { ReconciliationRunDTO } from '../dto/ReconciliationResultDTO.js';

export interface PspFeeConfigProvider {
  getActiveConfigs(): Promise<Map<string, FeeConfiguration>>;
}

export class RunReconciliationUseCase {
  constructor(
    private transactionRepository: ITransactionRepository,
    private settlementRepository: ISettlementRepository,
    private reconciliationRepository: IReconciliationRepository,
    private matchingEngine: MatchingEngine,
    private discrepancyDetector: DiscrepancyDetector,
    private feeConfigProvider: PspFeeConfigProvider,
  ) {}

  async execute(
    tolerancePercent: number = 2,
    settlementWindowDays: number = 7,
  ): Promise<ReconciliationRunDTO> {
    // 1. Create run
    const runId = uuidv4();
    const run: ReconciliationRunData = {
      id: runId,
      startedAt: new Date(),
      status: 'RUNNING',
      transactionsProcessed: 0,
      settlementsProcessed: 0,
      matchedCount: 0,
      missingCount: 0,
      delayedCount: 0,
      mismatchedCount: 0,
      orphanedCount: 0,
    };
    await this.reconciliationRepository.createRun(run);

    try {
      // 2. Load data
      const [transactions, settlements, feeConfigs] = await Promise.all([
        this.transactionRepository.findAll(),
        this.settlementRepository.findAll(),
        this.feeConfigProvider.getActiveConfigs(),
      ]);

      // 3. Run matching engine
      const { matched, unmatchedSettlements } = this.matchingEngine.matchTransactionsToSettlements(
        transactions,
        settlements,
        feeConfigs,
        settlementWindowDays,
        tolerancePercent,
      );

      // 4. Classify discrepancies
      const discrepancyResults = this.discrepancyDetector.classifyDiscrepancies(
        matched,
        feeConfigs,
        runId,
        tolerancePercent,
        settlementWindowDays,
      );

      // 5. Detect orphaned settlements
      const orphanedResults = this.discrepancyDetector.detectOrphanedSettlements(
        unmatchedSettlements,
        runId,
      );

      // 6. Combine results
      const allResults = [...discrepancyResults, ...orphanedResults];

      // 7. Save results
      await this.reconciliationRepository.saveResults(allResults);

      // 8. Calculate stats
      const counts = {
        matched: 0,
        missing: 0,
        delayed: 0,
        mismatched: 0,
        orphaned: 0,
      };
      const discrepancyByCurrency = new Map<string, Money>();

      for (const result of allResults) {
        switch (result.discrepancyType) {
          case DiscrepancyType.MATCHED:
            counts.matched++;
            break;
          case DiscrepancyType.MISSING:
            counts.missing++;
            if (result.amountDifference) {
              const cur = result.currency || 'USD';
              const current = discrepancyByCurrency.get(cur) || Money.zero(cur);
              discrepancyByCurrency.set(cur, current.add(
                new Money(result.amountDifference.toString(), cur),
              ));
            }
            break;
          case DiscrepancyType.DELAYED:
            counts.delayed++;
            break;
          case DiscrepancyType.MISMATCHED:
            counts.mismatched++;
            if (result.amountDifference) {
              const cur = result.currency || 'USD';
              const current = discrepancyByCurrency.get(cur) || Money.zero(cur);
              discrepancyByCurrency.set(cur, current.add(
                new Money(result.amountDifference.abs().toString(), cur),
              ));
            }
            break;
          case DiscrepancyType.ORPHANED:
            counts.orphaned++;
            if (result.amountDifference) {
              const cur = result.currency || 'USD';
              const current = discrepancyByCurrency.get(cur) || Money.zero(cur);
              discrepancyByCurrency.set(cur, current.add(
                new Money(result.amountDifference.abs().toString(), cur),
              ));
            }
            break;
        }
      }

      // Build per-currency totals as JSON
      const totals: Record<string, string> = {};
      for (const [cur, money] of discrepancyByCurrency) {
        totals[cur] = money.toString();
      }

      // 9. Update run
      const completedRun = await this.reconciliationRepository.updateRun(runId, {
        completedAt: new Date(),
        status: 'COMPLETED',
        transactionsProcessed: transactions.length,
        settlementsProcessed: settlements.length,
        matchedCount: counts.matched,
        missingCount: counts.missing,
        delayedCount: counts.delayed,
        mismatchedCount: counts.mismatched,
        orphanedCount: counts.orphaned,
        totalDiscrepancyAmount: JSON.stringify(totals),
      });

      return this.toDTO(completedRun);
    } catch (error) {
      await this.reconciliationRepository.updateRun(runId, {
        completedAt: new Date(),
        status: 'FAILED',
      });
      throw error;
    }
  }

  private toDTO(run: ReconciliationRunData): ReconciliationRunDTO {
    return {
      id: run.id,
      startedAt: run.startedAt.toISOString(),
      completedAt: run.completedAt?.toISOString(),
      status: run.status,
      transactionsProcessed: run.transactionsProcessed,
      settlementsProcessed: run.settlementsProcessed,
      matchedCount: run.matchedCount,
      missingCount: run.missingCount,
      delayedCount: run.delayedCount,
      mismatchedCount: run.mismatchedCount,
      orphanedCount: run.orphanedCount,
      totalDiscrepancyAmount: run.totalDiscrepancyAmount,
    };
  }
}
