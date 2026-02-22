import { Transaction } from '../../entities/Transaction.js';

export interface ITransactionRepository {
  findAll(): Promise<Transaction[]>;
  findById(id: string): Promise<Transaction | null>;
  findByExternalId(externalId: string): Promise<Transaction | null>;
  findSettleable(): Promise<Transaction[]>;
  bulkCreate(transactions: Omit<Transaction, 'id'>[]): Promise<number>;
  count(): Promise<number>;
}
