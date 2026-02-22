import { DiscrepancyType } from '../value-objects/DiscrepancyType.js';
import { Money } from '../value-objects/Money.js';

export interface ReconciliationResultProps {
  id: string;
  reconciliationRunId: string;
  transactionId?: string;
  settlementId?: string;
  discrepancyType: DiscrepancyType;
  confidenceScore: number;
  expectedAmount?: Money;
  actualAmount?: Money;
  amountDifference?: Money;
  currency?: string;
  notes?: string;
  createdAt: Date;
}

export class ReconciliationResult {
  public readonly id: string;
  public readonly reconciliationRunId: string;
  public readonly transactionId?: string;
  public readonly settlementId?: string;
  public readonly discrepancyType: DiscrepancyType;
  public readonly confidenceScore: number;
  public readonly expectedAmount?: Money;
  public readonly actualAmount?: Money;
  public readonly amountDifference?: Money;
  public readonly currency?: string;
  public readonly notes?: string;
  public readonly createdAt: Date;

  constructor(props: ReconciliationResultProps) {
    this.id = props.id;
    this.reconciliationRunId = props.reconciliationRunId;
    this.transactionId = props.transactionId;
    this.settlementId = props.settlementId;
    this.discrepancyType = props.discrepancyType;
    this.confidenceScore = props.confidenceScore;
    this.expectedAmount = props.expectedAmount;
    this.actualAmount = props.actualAmount;
    this.amountDifference = props.amountDifference;
    this.currency = props.currency;
    this.notes = props.notes;
    this.createdAt = props.createdAt;
  }

  requiresAttention(): boolean {
    return (
      this.discrepancyType !== DiscrepancyType.MATCHED &&
      this.discrepancyType !== DiscrepancyType.DELAYED
    );
  }

  isHighConfidence(): boolean {
    return this.confidenceScore >= 0.9;
  }
}
