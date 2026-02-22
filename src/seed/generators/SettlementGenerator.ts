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
    expectedDiscrepancies: {
      missing: number;
      mismatched: number;
      orphaned: number;
      delayed: number;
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

    return {
      settlements,
      expectedDiscrepancies: {
        missing: missingTxnIds.size,
        mismatched: mismatchedTxnIds.size,
        orphaned: ORPHANED_COUNT,
        delayed: delayedTxnIds.size,
      },
    };
  }
}
