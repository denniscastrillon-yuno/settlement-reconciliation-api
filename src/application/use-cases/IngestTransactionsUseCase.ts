import { v4 as uuidv4 } from 'uuid';
import { Transaction } from '../../domain/entities/Transaction.js';
import { Money } from '../../domain/value-objects/Money.js';
import { TransactionStatus } from '../../domain/value-objects/TransactionStatus.js';
import { ITransactionRepository } from '../../domain/interfaces/repositories/ITransactionRepository.js';
import { TransactionDTO, TransactionIngestResponse } from '../dto/TransactionDTO.js';

export class IngestTransactionsUseCase {
  constructor(private transactionRepository: ITransactionRepository) {}

  async execute(transactions: TransactionDTO[]): Promise<TransactionIngestResponse> {
    const domainTransactions = transactions.map((dto) => {
      const txn = new Transaction({
        id: dto.id || uuidv4(),
        externalId: dto.externalId,
        customerId: dto.customerId,
        customerReference: dto.customerReference,
        amount: new Money(dto.amount, dto.currency),
        currency: dto.currency,
        pspName: dto.pspName,
        status: dto.status as TransactionStatus,
        createdAt: dto.createdAt ? new Date(dto.createdAt) : new Date(),
        processedAt: dto.processedAt ? new Date(dto.processedAt) : undefined,
        metadata: dto.metadata ? JSON.stringify(dto.metadata) : undefined,
      });
      return txn;
    });

    const inserted = await this.transactionRepository.bulkCreate(domainTransactions);

    return {
      inserted,
      message: `Successfully ingested ${inserted} transactions`,
    };
  }
}
