import { Settlement } from '../../entities/Settlement.js';

export interface ISettlementRepository {
  findAll(): Promise<Settlement[]>;
  findById(id: string): Promise<Settlement | null>;
  findByTransactionReference(reference: string): Promise<Settlement[]>;
  bulkCreate(settlements: Omit<Settlement, 'id'>[]): Promise<number>;
  count(): Promise<number>;
}
