import { differenceInDays } from 'date-fns';
import { Money } from '../value-objects/Money.js';
import { TransactionStatus } from '../value-objects/TransactionStatus.js';

export interface TransactionProps {
  id: string;
  externalId: string;
  customerId: string;
  customerReference?: string;
  amount: Money;
  currency: string;
  pspName: string;
  status: TransactionStatus;
  createdAt: Date;
  processedAt?: Date;
  metadata?: string;
}

export class Transaction {
  public readonly id: string;
  public readonly externalId: string;
  public readonly customerId: string;
  public readonly customerReference?: string;
  public readonly amount: Money;
  public readonly currency: string;
  public readonly pspName: string;
  public readonly status: TransactionStatus;
  public readonly createdAt: Date;
  public readonly processedAt?: Date;
  public readonly metadata?: string;

  constructor(props: TransactionProps) {
    this.id = props.id;
    this.externalId = props.externalId;
    this.customerId = props.customerId;
    this.customerReference = props.customerReference;
    this.amount = props.amount;
    this.currency = props.currency;
    this.pspName = props.pspName;
    this.status = props.status;
    this.createdAt = props.createdAt;
    this.processedAt = props.processedAt;
    this.metadata = props.metadata;
  }

  isSettleable(): boolean {
    return this.status === TransactionStatus.COMPLETED;
  }

  daysSinceCreation(referenceDate: Date = new Date()): number {
    return differenceInDays(referenceDate, this.createdAt);
  }

  isWithinSettlementWindow(days: number, referenceDate: Date = new Date()): boolean {
    return this.daysSinceCreation(referenceDate) <= days;
  }
}
