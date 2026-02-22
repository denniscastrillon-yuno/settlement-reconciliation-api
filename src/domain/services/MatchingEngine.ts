import { differenceInDays } from 'date-fns';
import { Transaction } from '../entities/Transaction.js';
import { Settlement } from '../entities/Settlement.js';
import { FeeCalculator, FeeConfiguration } from './FeeCalculator.js';
import { Money } from '../value-objects/Money.js';

export interface MatchResult {
  transaction: Transaction;
  settlement: Settlement | null;
  confidenceScore: number;
  expectedAmount?: Money;
}

export class MatchingEngine {
  private feeCalculator: FeeCalculator;

  constructor(feeCalculator: FeeCalculator) {
    this.feeCalculator = feeCalculator;
  }

  matchTransactionsToSettlements(
    transactions: Transaction[],
    settlements: Settlement[],
    feeConfigs: Map<string, FeeConfiguration>,
    settlementWindowDays: number = 7,
    tolerancePercent: number = 2,
  ): { matched: MatchResult[]; unmatchedSettlements: Settlement[] } {
    const results: MatchResult[] = [];
    const usedSettlementIds = new Set<string>();

    // Build settlement lookup by transaction reference for O(1) exact matching
    const settlementByRef = new Map<string, Settlement[]>();
    for (const settlement of settlements) {
      const key = `${settlement.transactionReference}::${settlement.pspName}`;
      if (!settlementByRef.has(key)) {
        settlementByRef.set(key, []);
      }
      settlementByRef.get(key)!.push(settlement);
    }

    // Pass 1: Exact matching by transactionReference + pspName
    for (const txn of transactions) {
      if (!txn.isSettleable()) continue;

      const key = `${txn.externalId}::${txn.pspName}`;
      const candidates = settlementByRef.get(key) || [];

      let bestMatch: Settlement | null = null;
      for (const candidate of candidates) {
        if (!usedSettlementIds.has(candidate.id)) {
          bestMatch = candidate;
          break;
        }
      }

      if (bestMatch) {
        usedSettlementIds.add(bestMatch.id);
        const feeConfig = feeConfigs.get(txn.pspName);
        const expectedAmount = feeConfig
          ? this.feeCalculator.calculateExpectedSettlement(txn.amount, feeConfig)
          : undefined;

        results.push({
          transaction: txn,
          settlement: bestMatch,
          confidenceScore: 1.0,
          expectedAmount,
        });
      }
    }

    const matchedTxnIds = new Set(results.map((r) => r.transaction.id));

    // Pass 2: Fuzzy matching for unmatched settleable transactions
    const unmatchedTxns = transactions.filter(
      (t) => t.isSettleable() && !matchedTxnIds.has(t.id),
    );
    const unmatchedSettlements = settlements.filter(
      (s) => !usedSettlementIds.has(s.id),
    );

    for (const txn of unmatchedTxns) {
      const feeConfig = feeConfigs.get(txn.pspName);
      const expectedAmount = feeConfig
        ? this.feeCalculator.calculateExpectedSettlement(txn.amount, feeConfig)
        : txn.amount;

      let bestFuzzyMatch: Settlement | null = null;
      let bestScore = 0;

      for (const settlement of unmatchedSettlements) {
        if (usedSettlementIds.has(settlement.id)) continue;
        if (settlement.pspName !== txn.pspName) continue;
        if (settlement.currency !== txn.currency) continue;

        // Settlement must be 0-7 days after transaction
        const daysBetween = differenceInDays(settlement.settledAt, txn.createdAt);
        if (daysBetween < 0 || daysBetween > settlementWindowDays) continue;

        // Amount must be within tolerance
        const amountDiffPct = expectedAmount.percentageDifference(settlement.settlementAmount);
        if (amountDiffPct > tolerancePercent) continue;

        // Calculate confidence score
        const score = this.calculateFuzzyConfidence(
          daysBetween,
          settlementWindowDays,
          amountDiffPct,
          tolerancePercent,
          txn.externalId,
          settlement.transactionReference,
        );

        if (score > bestScore && score >= 0.7) {
          bestScore = score;
          bestFuzzyMatch = settlement;
        }
      }

      if (bestFuzzyMatch) {
        usedSettlementIds.add(bestFuzzyMatch.id);
        results.push({
          transaction: txn,
          settlement: bestFuzzyMatch,
          confidenceScore: bestScore,
          expectedAmount,
        });
      } else {
        results.push({
          transaction: txn,
          settlement: null,
          confidenceScore: 0,
          expectedAmount,
        });
      }
    }

    // Add non-settleable transactions that were skipped
    const processedTxnIds = new Set(results.map((r) => r.transaction.id));
    for (const txn of transactions) {
      if (!processedTxnIds.has(txn.id) && !txn.isSettleable()) {
        // Non-settleable transactions are not matched
        continue;
      }
    }

    // Collect truly unmatched settlements (orphans)
    const orphanedSettlements = settlements.filter(
      (s) => !usedSettlementIds.has(s.id),
    );

    return { matched: results, unmatchedSettlements: orphanedSettlements };
  }

  private calculateFuzzyConfidence(
    daysBetween: number,
    maxDays: number,
    amountDiffPct: number,
    maxDiffPct: number,
    txnReference: string,
    settlementReference: string,
  ): number {
    // Base score
    let score = 0.5;

    // Date proximity: closer = better (0 to 0.3)
    score += 0.3 * (1 - daysBetween / maxDays);

    // Amount accuracy: closer = better (0 to 0.3)
    score += 0.3 * (1 - amountDiffPct / maxDiffPct);

    // Partial reference match bonus (0 or 0.2)
    if (this.hasPartialReferenceMatch(txnReference, settlementReference)) {
      score += 0.2;
    }

    return Math.min(score, 1.0);
  }

  private hasPartialReferenceMatch(ref1: string, ref2: string): boolean {
    if (!ref1 || !ref2) return false;

    const r1 = ref1.toLowerCase();
    const r2 = ref2.toLowerCase();

    // Check if one contains a significant substring of the other
    if (r1.length >= 4 && r2.includes(r1.substring(0, Math.min(8, r1.length)))) {
      return true;
    }
    if (r2.length >= 4 && r1.includes(r2.substring(0, Math.min(8, r2.length)))) {
      return true;
    }

    return false;
  }
}
