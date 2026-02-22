import { v4 as uuidv4 } from 'uuid';
import { addDays, addHours } from 'date-fns';
import Decimal from 'decimal.js';
import { RawTransaction } from './TransactionGenerator.js';
import { TransactionStatus } from '../../domain/value-objects/TransactionStatus.js';
import { FeeCalculator, FeeConfiguration, FeeType } from '../../domain/services/FeeCalculator.js';
import { Money } from '../../domain/value-objects/Money.js';

export interface RawSettlement {
  id: string;
  transactionReference: string;
  pspName: string;
  settlementAmount: string;
  currency: string;
  settledAt: Date;
  pspBatchId: string | null;
  pspFeeAmount: string;
  settlementBatchId: string | null;
  metadata: string | null;
}

export interface RawSettlementBatch {
  id: string;
  batchReference: string;
  pspName: string;
  totalAmount: string;
  currency: string;
  settledAt: Date;
  transactionCount: number;
}

const FEE_CONFIGS: Record<string, FeeConfiguration> = {
  FlutterwaveNG: { pspName: 'FlutterwaveNG', feeType: FeeType.PERCENTAGE, feeValue: '1.4', currency: 'NGN' },
  PaystackNG: { pspName: 'PaystackNG', feeType: FeeType.MIXED, feeValue: '1.5', flatFee: '100', currency: 'NGN' },
  PesaPalKE: { pspName: 'PesaPalKE', feeType: FeeType.PERCENTAGE, feeValue: '2.9', currency: 'KES' },
  PayfastZA: { pspName: 'PayfastZA', feeType: FeeType.MIXED, feeValue: '2.85', flatFee: '2', currency: 'ZAR' },
  YunoUSD: { pspName: 'YunoUSD', feeType: FeeType.PERCENTAGE, feeValue: '2.0', currency: 'USD' },
};

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

export class SettlementGenerator {
  private feeCalculator: FeeCalculator;
  private random: () => number;

  constructor(seed: number = 123) {
    this.feeCalculator = new FeeCalculator();
    this.random = seededRandom(seed);
  }

  generate(transactions: RawTransaction[]): {
    settlements: RawSettlement[];
    batches: RawSettlementBatch[];
    expectedDiscrepancies: {
      missing: number;
      mismatched: number;
      orphaned: number;
      delayed: number;
      fuzzyMatched: number;
    };
  } {
    const settlements: RawSettlement[] = [];
    const now = new Date();

    // Filter to COMPLETED transactions only
    const completedTxns = transactions.filter(
      (t) => t.status === TransactionStatus.COMPLETED,
    );

    // Sort by createdAt to identify old vs recent
    const sorted = [...completedTxns].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
    );

    // Classify transactions by age
    const sevenDaysAgo = addDays(now, -7);
    const oldTxns = sorted.filter((t) => t.createdAt < sevenDaysAgo);
    const recentTxns = sorted.filter((t) => t.createdAt >= sevenDaysAgo);

    // Discrepancy targets
    const MISSING_COUNT = 18;
    const MISMATCHED_COUNT = 7;
    const ORPHANED_COUNT = 5;
    const DELAYED_COUNT = Math.min(10, recentTxns.length);

    // Select transactions to be MISSING (old txns with no settlement)
    const missingTxnIds = new Set<string>();
    for (let i = 0; i < Math.min(MISSING_COUNT, oldTxns.length); i++) {
      missingTxnIds.add(oldTxns[i].id);
    }

    // Select transactions to be DELAYED (recent txns with no settlement)
    const delayedTxnIds = new Set<string>();
    for (let i = 0; i < Math.min(DELAYED_COUNT, recentTxns.length); i++) {
      delayedTxnIds.add(recentTxns[i].id);
    }

    // Select transactions to be MISMATCHED (will have wrong amounts)
    const mismatchCandidates = sorted.filter(
      (t) => !missingTxnIds.has(t.id) && !delayedTxnIds.has(t.id),
    );
    const mismatchedTxnIds = new Set<string>();
    for (let i = 0; i < Math.min(MISMATCHED_COUNT, mismatchCandidates.length); i++) {
      mismatchedTxnIds.add(mismatchCandidates[i].id);
    }

    // Generate settlements for non-missing, non-delayed transactions
    for (const txn of sorted) {
      if (missingTxnIds.has(txn.id) || delayedTxnIds.has(txn.id)) {
        continue; // No settlement for these
      }

      const feeConfig = FEE_CONFIGS[txn.pspName];
      const txnAmount = new Money(txn.amount, txn.currency);
      const fee = this.feeCalculator.calculateFee(txnAmount, feeConfig);
      let settlementAmount = txnAmount.subtract(fee);

      // Apply mismatch if selected
      if (mismatchedTxnIds.has(txn.id)) {
        // Introduce 5-15% error
        const errorPercent = 5 + this.random() * 10;
        const direction = this.random() > 0.5 ? 1 : -1;
        const errorFactor = new Decimal(1).plus(
          new Decimal(direction * errorPercent).div(100),
        );
        settlementAmount = new Money(
          settlementAmount.toDecimal().times(errorFactor).toFixed(2),
          txn.currency,
        );
      }

      // Settlement date: 1-5 days after transaction
      const daysToSettle = 1 + Math.floor(this.random() * 5);
      const settledAt = addHours(
        addDays(txn.createdAt, daysToSettle),
        this.random() * 12,
      );

      const batchId = `BATCH-${txn.pspName}-${settledAt.toISOString().slice(0, 10)}`;

      settlements.push({
        id: uuidv4(),
        transactionReference: txn.externalId,
        pspName: txn.pspName,
        settlementAmount: settlementAmount.toString(),
        currency: txn.currency,
        settledAt,
        pspBatchId: batchId,
        pspFeeAmount: fee.toString(),
        settlementBatchId: null,
        metadata: JSON.stringify({
          originalAmount: txn.amount,
          feeType: feeConfig.feeType,
          feeRate: feeConfig.feeValue,
        }),
      });
    }

    // Generate ORPHANED settlements (fake, no matching transaction)
    for (let i = 0; i < ORPHANED_COUNT; i++) {
      const pspIndex = i % Object.keys(FEE_CONFIGS).length;
      const pspName = Object.keys(FEE_CONFIGS)[pspIndex];
      const config = FEE_CONFIGS[pspName];

      const fakeRef = `GHOST-${pspName}-${uuidv4().slice(0, 8)}`;
      const amount = (100 + this.random() * 5000).toFixed(2);

      settlements.push({
        id: uuidv4(),
        transactionReference: fakeRef,
        pspName,
        settlementAmount: amount,
        currency: config.currency,
        settledAt: addDays(now, -(1 + Math.floor(this.random() * 10))),
        pspBatchId: `BATCH-ORPHAN-${i}`,
        pspFeeAmount: '0',
        settlementBatchId: null,
        metadata: JSON.stringify({ note: 'Orphaned settlement - no matching transaction' }),
      });
    }

    // --- Fix 3: Create fuzzy-match test data ---
    // Pick ~3 COMPLETED transactions that already have exact-match settlements
    // Remove the original settlement and create a replacement with altered reference
    const FUZZY_COUNT = 3;
    const exactMatchedTxns = sorted.filter(
      (t) => !missingTxnIds.has(t.id) && !delayedTxnIds.has(t.id) && !mismatchedTxnIds.has(t.id),
    );
    // Pick from the middle of the list to avoid edge cases
    const fuzzyTargetStart = Math.floor(exactMatchedTxns.length / 2);
    const fuzzyTargets = exactMatchedTxns.slice(fuzzyTargetStart, fuzzyTargetStart + FUZZY_COUNT);
    let fuzzyMatchedCount = 0;

    for (const txn of fuzzyTargets) {
      // Find and remove the original exact-match settlement
      const origIdx = settlements.findIndex(
        (s) => s.transactionReference === txn.externalId && s.pspName === txn.pspName,
      );
      if (origIdx === -1) continue;

      const origSettlement = settlements[origIdx];
      settlements.splice(origIdx, 1);

      // Create altered reference: keep first 8 chars, change the rest
      // This ensures hasPartialReferenceMatch() returns true (first 4-8 chars match)
      const origRef = txn.externalId;
      const alteredRef = origRef.substring(0, 8) + '-FUZZ-' + uuidv4().slice(0, 4);

      // Use the correct fee-deducted amount with a noticeable variance (1.0-1.8%)
      // This keeps it within the 2% tolerance but produces a visible sub-1.0 confidence score
      const feeConfig = FEE_CONFIGS[txn.pspName];
      const txnAmount = new Money(txn.amount, txn.currency);
      const fee = this.feeCalculator.calculateFee(txnAmount, feeConfig);
      const correctAmount = txnAmount.subtract(fee);
      const variancePct = 1.0 + this.random() * 0.8; // 1.0-1.8%
      const direction = this.random() > 0.5 ? 1 : -1;
      const fuzzyFactor = new Decimal(1).plus(new Decimal(direction * variancePct).div(100));
      const fuzzyAmount = new Money(
        correctAmount.toDecimal().times(fuzzyFactor).toFixed(2),
        txn.currency,
      );

      // Settlement date: 4-6 days after transaction (within 7-day window but distant)
      // Larger gap produces lower date-proximity component in confidence score
      const daysToSettle = 4 + Math.floor(this.random() * 3);
      const settledAt = addHours(
        addDays(txn.createdAt, daysToSettle),
        this.random() * 12,
      );

      const batchId = `BATCH-${txn.pspName}-${settledAt.toISOString().slice(0, 10)}`;

      settlements.push({
        id: uuidv4(),
        transactionReference: alteredRef,
        pspName: txn.pspName,
        settlementAmount: fuzzyAmount.toString(),
        currency: txn.currency,
        settledAt,
        pspBatchId: batchId,
        pspFeeAmount: fee.toString(),
        settlementBatchId: null,
        metadata: JSON.stringify({
          originalAmount: txn.amount,
          feeType: feeConfig.feeType,
          feeRate: feeConfig.feeValue,
          fuzzyMatch: true,
          originalReference: origRef,
        }),
      });

      fuzzyMatchedCount++;
    }

    // --- Fix 1: Build SettlementBatch records ---
    const batchMap = new Map<string, {
      pspName: string;
      currency: string;
      totalAmount: Decimal;
      transactionCount: number;
      settledAt: Date;
    }>();

    for (const stl of settlements) {
      if (!stl.pspBatchId) continue;
      const existing = batchMap.get(stl.pspBatchId);
      if (existing) {
        existing.totalAmount = existing.totalAmount.plus(new Decimal(stl.settlementAmount));
        existing.transactionCount++;
        // Use the earliest settledAt for the batch
        if (stl.settledAt < existing.settledAt) {
          existing.settledAt = stl.settledAt;
        }
      } else {
        batchMap.set(stl.pspBatchId, {
          pspName: stl.pspName,
          currency: stl.currency,
          totalAmount: new Decimal(stl.settlementAmount),
          transactionCount: 1,
          settledAt: stl.settledAt,
        });
      }
    }

    const batches: RawSettlementBatch[] = [];
    const batchIdMap = new Map<string, string>(); // pspBatchId -> batch UUID

    for (const [batchRef, data] of batchMap) {
      const batchId = uuidv4();
      batchIdMap.set(batchRef, batchId);
      batches.push({
        id: batchId,
        batchReference: batchRef,
        pspName: data.pspName,
        totalAmount: data.totalAmount.toFixed(2),
        currency: data.currency,
        settledAt: data.settledAt,
        transactionCount: data.transactionCount,
      });
    }

    // Assign settlementBatchId on each settlement
    for (const stl of settlements) {
      if (stl.pspBatchId && batchIdMap.has(stl.pspBatchId)) {
        stl.settlementBatchId = batchIdMap.get(stl.pspBatchId)!;
      }
    }

    return {
      settlements,
      batches,
      expectedDiscrepancies: {
        missing: missingTxnIds.size,
        mismatched: mismatchedTxnIds.size,
        orphaned: ORPHANED_COUNT,
        delayed: delayedTxnIds.size,
        fuzzyMatched: fuzzyMatchedCount,
      },
    };
  }
}
