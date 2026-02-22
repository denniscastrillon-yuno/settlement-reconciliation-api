import { PrismaClient, Transaction as PrismaTransaction } from '@prisma/client';
import { Transaction } from '../../../domain/entities/Transaction.js';
import { Money } from '../../../domain/value-objects/Money.js';
import { TransactionStatus } from '../../../domain/value-objects/TransactionStatus.js';
import { ITransactionRepository } from '../../../domain/interfaces/repositories/ITransactionRepository.js';

export class PrismaTransactionRepository implements ITransactionRepository {
  constructor(private prisma: PrismaClient) {}

  async findAll(): Promise<Transaction[]> {
    const records = await this.prisma.transaction.findMany();
    return records.map(this.toDomain);
  }

  async findById(id: string): Promise<Transaction | null> {
    const record = await this.prisma.transaction.findUnique({ where: { id } });
    return record ? this.toDomain(record) : null;
  }

  async findByExternalId(externalId: string): Promise<Transaction | null> {
    const record = await this.prisma.transaction.findUnique({
      where: { externalId },
    });
    return record ? this.toDomain(record) : null;
  }

  async findSettleable(): Promise<Transaction[]> {
    const records = await this.prisma.transaction.findMany({
      where: { status: TransactionStatus.COMPLETED },
    });
    return records.map(this.toDomain);
  }

  async bulkCreate(transactions: Omit<Transaction, 'id'>[]): Promise<number> {
    const data = transactions.map((t) => ({
      id: (t as Transaction).id || undefined,
      externalId: t.externalId,
      customerId: t.customerId,
      customerReference: t.customerReference || null,
      amount: t.amount.toString(),
      currency: t.currency,
      pspName: t.pspName,
      status: t.status,
      createdAt: t.createdAt,
      processedAt: t.processedAt || null,
      metadata: t.metadata || null,
    }));

    // SQLite doesn't support createMany well with skipDuplicates,
    // so we use a transaction with individual creates
    let count = 0;
    await this.prisma.$transaction(async (tx) => {
      for (const d of data) {
        try {
          await tx.transaction.create({ data: d });
          count++;
        } catch (e: unknown) {
          // Skip duplicates (unique constraint on externalId)
          if (e instanceof Error && e.message.includes('Unique constraint')) {
            continue;
          }
          throw e;
        }
      }
    });

    return count;
  }

  async count(): Promise<number> {
    return this.prisma.transaction.count();
  }

  private toDomain(record: PrismaTransaction): Transaction {
    return new Transaction({
      id: record.id,
      externalId: record.externalId,
      customerId: record.customerId,
      customerReference: record.customerReference || undefined,
      amount: new Money(record.amount, record.currency),
      currency: record.currency,
      pspName: record.pspName,
      status: record.status as TransactionStatus,
      createdAt: record.createdAt,
      processedAt: record.processedAt || undefined,
      metadata: record.metadata || undefined,
    });
  }
}
