import { v4 as uuidv4 } from 'uuid';
import { ReconciliationResult } from '../entities/ReconciliationResult.js';
import { Settlement } from '../entities/Settlement.js';
import { DiscrepancyType } from '../value-objects/DiscrepancyType.js';
import { Money } from '../value-objects/Money.js';
import { FeeCalculator, FeeConfiguration } from './FeeCalculator.js';
import { MatchResult } from './MatchingEngine.js';

export class DiscrepancyDetector {
  private feeCalculator: FeeCalculator;

  constructor(feeCalculator: FeeCalculator) {
    this.feeCalculator = feeCalculator;
  }

  classifyDiscrepancies(
    matchResults: MatchResult[],
    feeConfigs: Map<string, FeeConfiguration>,
    reconciliationRunId: string,
    tolerancePercent: number = 2,
    settlementWindowDays: number = 7,
  ): ReconciliationResult[] {
    const results: ReconciliationResult[] = [];

    for (const match of matchResults) {
      const { transaction, settlement, confidenceScore, expectedAmount } = match;

      if (settlement) {
        // Transaction has a settlement — check amount
        const feeConfig = feeConfigs.get(transaction.pspName);
        const expected = expectedAmount
          || (feeConfig
            ? this.feeCalculator.calculateExpectedSettlement(transaction.amount, feeConfig)
            : transaction.amount);

        const validation = this.feeCalculator.validateSettlement(
          expected,
          settlement.settlementAmount,
          tolerancePercent,
        );

        if (validation.isValid) {
          // MATCHED
          results.push(
            new ReconciliationResult({
              id: uuidv4(),
              reconciliationRunId,
              transactionId: transaction.id,
              settlementId: settlement.id,
              discrepancyType: DiscrepancyType.MATCHED,
              confidenceScore,
              expectedAmount: expected,
              actualAmount: settlement.settlementAmount,
              amountDifference: validation.difference,
              currency: transaction.currency,
              notes: `Matched with ${validation.percentDiff.toFixed(2)}% variance. Fee config: ${feeConfig?.feeType || 'N/A'}`,
              createdAt: new Date(),
            }),
          );
        } else {
          // MISMATCHED
          const feeInfo = feeConfig
            ? `${feeConfig.feeValue}% ${feeConfig.feeType.toLowerCase()} fee`
            : 'unknown fee';
          results.push(
            new ReconciliationResult({
              id: uuidv4(),
              reconciliationRunId,
              transactionId: transaction.id,
              settlementId: settlement.id,
              discrepancyType: DiscrepancyType.MISMATCHED,
              confidenceScore,
              expectedAmount: expected,
              actualAmount: settlement.settlementAmount,
              amountDifference: validation.difference,
              currency: transaction.currency,
              notes: `Expected ${expected.toString()} ${transaction.currency} after ${feeInfo}, received ${settlement.settlementAmount.toString()} ${settlement.currency}. Variance: ${validation.percentDiff.toFixed(2)}% (tolerance: ${tolerancePercent}%)`,
              createdAt: new Date(),
            }),
          );
        }
      } else {
        // No settlement found
        const daysSinceCreation = transaction.daysSinceCreation();

        if (daysSinceCreation > settlementWindowDays) {
          // MISSING — ghost transaction
          results.push(
            new ReconciliationResult({
              id: uuidv4(),
              reconciliationRunId,
              transactionId: transaction.id,
              settlementId: undefined,
              discrepancyType: DiscrepancyType.MISSING,
              confidenceScore: 0,
              expectedAmount: expectedAmount,
              actualAmount: undefined,
              amountDifference: expectedAmount,
              currency: transaction.currency,
              notes: `No settlement found for ${transaction.pspName} transaction ${transaction.externalId}. Transaction is ${daysSinceCreation} days old, exceeding the ${settlementWindowDays}-day settlement window. Amount: ${transaction.amount.toString()} ${transaction.currency}`,
              createdAt: new Date(),
            }),
          );
        } else {
          // DELAYED — still within window
          results.push(
            new ReconciliationResult({
              id: uuidv4(),
              reconciliationRunId,
              transactionId: transaction.id,
              settlementId: undefined,
              discrepancyType: DiscrepancyType.DELAYED,
              confidenceScore: 0,
              expectedAmount: expectedAmount,
              actualAmount: undefined,
              amountDifference: undefined,
              currency: transaction.currency,
              notes: `Settlement pending for ${transaction.pspName} transaction ${transaction.externalId}. Transaction is ${daysSinceCreation} days old, within the ${settlementWindowDays}-day settlement window. Expected settlement: ${expectedAmount?.toString() || transaction.amount.toString()} ${transaction.currency}`,
              createdAt: new Date(),
            }),
          );
        }
      }
    }

    return results;
  }

  detectOrphanedSettlements(
    orphanedSettlements: Settlement[],
    reconciliationRunId: string,
  ): ReconciliationResult[] {
    return orphanedSettlements.map(
      (settlement) =>
        new ReconciliationResult({
          id: uuidv4(),
          reconciliationRunId,
          transactionId: undefined,
          settlementId: settlement.id,
          discrepancyType: DiscrepancyType.ORPHANED,
          confidenceScore: 0,
          expectedAmount: undefined,
          actualAmount: settlement.settlementAmount,
          amountDifference: settlement.settlementAmount,
          currency: settlement.currency,
          notes: `Settlement from ${settlement.pspName} references transaction "${settlement.transactionReference}" which does not exist. Amount: ${settlement.settlementAmount.toString()} ${settlement.currency}. Settled at: ${settlement.settledAt.toISOString()}`,
          createdAt: new Date(),
        }),
    );
  }
}
