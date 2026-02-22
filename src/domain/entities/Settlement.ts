import { differenceInDays } from 'date-fns';
import { Money } from '../value-objects/Money.js';

export interface SettlementProps {
  id: string;
  transactionReference: string;
  pspName: string;
  settlementAmount: Money;
  currency: string;
  settledAt: Date;
  pspBatchId?: string;
  pspFeeAmount?: string;
  settlementBatchId?: string;
  metadata?: string;
}

export class Settlement {
  public readonly id: string;
  public readonly transactionReference: string;
  public readonly pspName: string;
  public readonly settlementAmount: Money;
  public readonly currency: string;
  public readonly settledAt: Date;
  public readonly pspBatchId?: string;
  public readonly pspFeeAmount?: string;
  public readonly settlementBatchId?: string;
  public readonly metadata?: string;

  constructor(props: SettlementProps) {
    this.id = props.id;
    this.transactionReference = props.transactionReference;
    this.pspName = props.pspName;
    this.settlementAmount = props.settlementAmount;
    this.currency = props.currency;
    this.settledAt = props.settledAt;
    this.pspBatchId = props.pspBatchId;
    this.pspFeeAmount = props.pspFeeAmount;
    this.settlementBatchId = props.settlementBatchId;
    this.metadata = props.metadata;
  }

  daysSinceSettlement(referenceDate: Date = new Date()): number {
    return differenceInDays(referenceDate, this.settledAt);
  }
}
