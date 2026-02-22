import { PrismaClient, Settlement as PrismaSettlement } from '@prisma/client';
import { Settlement } from '../../../domain/entities/Settlement.js';
import { Money } from '../../../domain/value-objects/Money.js';
import { ISettlementRepository } from '../../../domain/interfaces/repositories/ISettlementRepository.js';

export class PrismaSettlementRepository implements ISettlementRepository {
  constructor(private prisma: PrismaClient) {}

  async findAll(): Promise<Settlement[]> {
    const records = await this.prisma.settlement.findMany();
    return records.map(this.toDomain);
  }

  async findById(id: string): Promise<Settlement | null> {
    const record = await this.prisma.settlement.findUnique({ where: { id } });
    return record ? this.toDomain(record) : null;
  }

  async findByTransactionReference(reference: string): Promise<Settlement[]> {
    const records = await this.prisma.settlement.findMany({
      where: { transactionReference: reference },
    });
    return records.map(this.toDomain);
  }

  async bulkCreate(settlements: Omit<Settlement, 'id'>[]): Promise<number> {
    const data = settlements.map((s) => ({
      id: (s as Settlement).id || undefined,
      transactionReference: s.transactionReference,
      pspName: s.pspName,
      settlementAmount: s.settlementAmount.toString(),
      currency: s.currency,
      settledAt: s.settledAt,
      pspBatchId: s.pspBatchId || null,
      pspFeeAmount: s.pspFeeAmount || null,
      settlementBatchId: s.settlementBatchId || null,
      metadata: s.metadata || null,
    }));

    let count = 0;
    await this.prisma.$transaction(async (tx) => {
      for (const d of data) {
        await tx.settlement.create({ data: d });
        count++;
      }
    });

    return count;
  }

  async count(): Promise<number> {
    return this.prisma.settlement.count();
  }

  private toDomain(record: PrismaSettlement): Settlement {
    return new Settlement({
      id: record.id,
      transactionReference: record.transactionReference,
      pspName: record.pspName,
      settlementAmount: new Money(record.settlementAmount, record.currency),
      currency: record.currency,
      settledAt: record.settledAt,
      pspBatchId: record.pspBatchId || undefined,
      pspFeeAmount: record.pspFeeAmount || undefined,
      settlementBatchId: record.settlementBatchId || undefined,
      metadata: record.metadata || undefined,
    });
  }
}
