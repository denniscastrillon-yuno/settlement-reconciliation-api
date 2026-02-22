import { v4 as uuidv4 } from 'uuid';
import { subDays, addHours } from 'date-fns';
import { TransactionStatus } from '../../domain/value-objects/TransactionStatus.js';

export interface RawTransaction {
  id: string;
  externalId: string;
  customerId: string;
  customerReference: string;
  amount: string;
  currency: string;
  pspName: string;
  status: TransactionStatus;
  createdAt: Date;
  processedAt: Date | null;
  metadata: string | null;
}

const PSP_CONFIGS = [
  { name: 'FlutterwaveNG', currency: 'NGN', prefix: 'FW', amountMultiplier: 460, weight: 0.30 },
  { name: 'PaystackNG', currency: 'NGN', prefix: 'PS', amountMultiplier: 460, weight: 0.25 },
  { name: 'PesaPalKE', currency: 'KES', prefix: 'PP', amountMultiplier: 130, weight: 0.20 },
  { name: 'PayfastZA', currency: 'ZAR', prefix: 'PF', amountMultiplier: 18, weight: 0.15 },
  { name: 'YunoUSD', currency: 'USD', prefix: 'YN', amountMultiplier: 1, weight: 0.10 },
];

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

export class TransactionGenerator {
  private random: () => number;

  constructor(seed: number = 42) {
    this.random = seededRandom(seed);
  }

  generate(count: number = 380, daysBack: number = 14): RawTransaction[] {
    const transactions: RawTransaction[] = [];
    const now = new Date();
    const baseDate = subDays(now, daysBack);

    // Status distribution: 80% COMPLETED, 10% FAILED, 5% PENDING, 5% REFUNDED
    const statusDistribution = this.generateStatusDistribution(count);

    for (let i = 0; i < count; i++) {
      const psp = this.selectWeightedPsp();
      const status = statusDistribution[i];

      // Amount: $5-$500 USD equivalent, converted to local currency
      const usdAmount = 5 + this.random() * 495;
      const localAmount = (usdAmount * psp.amountMultiplier).toFixed(2);

      // Created at: spread over daysBack period
      const dayOffset = this.random() * daysBack;
      const hourOffset = this.random() * 24;
      const createdAt = addHours(subDays(now, daysBack - dayOffset), hourOffset);

      const externalId = `${psp.prefix}-${Date.now().toString(36)}-${i.toString(36).padStart(4, '0')}`;
      const customerId = `CUST-${(1000 + Math.floor(this.random() * 9000)).toString()}`;

      transactions.push({
        id: uuidv4(),
        externalId,
        customerId,
        customerReference: `REF-${customerId}-${i}`,
        amount: localAmount,
        currency: psp.currency,
        pspName: psp.name,
        status,
        createdAt,
        processedAt: status === TransactionStatus.COMPLETED
          ? addHours(createdAt, this.random() * 2)
          : null,
        metadata: JSON.stringify({
          channel: ['web', 'mobile', 'api'][Math.floor(this.random() * 3)],
          region: psp.name.slice(-2),
        }),
      });
    }

    return transactions;
  }

  private selectWeightedPsp() {
    const r = this.random();
    let cumulative = 0;
    for (const psp of PSP_CONFIGS) {
      cumulative += psp.weight;
      if (r < cumulative) return psp;
    }
    return PSP_CONFIGS[PSP_CONFIGS.length - 1];
  }

  private generateStatusDistribution(count: number): TransactionStatus[] {
    const statuses: TransactionStatus[] = [];
    const completed = Math.floor(count * 0.80);
    const failed = Math.floor(count * 0.10);
    const pending = Math.floor(count * 0.05);
    const refunded = count - completed - failed - pending;

    for (let i = 0; i < completed; i++) statuses.push(TransactionStatus.COMPLETED);
    for (let i = 0; i < failed; i++) statuses.push(TransactionStatus.FAILED);
    for (let i = 0; i < pending; i++) statuses.push(TransactionStatus.PENDING);
    for (let i = 0; i < refunded; i++) statuses.push(TransactionStatus.REFUNDED);

    // Shuffle using Fisher-Yates
    for (let i = statuses.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [statuses[i], statuses[j]] = [statuses[j], statuses[i]];
    }

    return statuses;
  }
}
