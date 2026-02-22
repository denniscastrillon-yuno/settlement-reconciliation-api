export interface SettlementDTO {
  id?: string;
  transactionReference: string;
  pspName: string;
  settlementAmount: string;
  currency: string;
  settledAt: string;
  pspBatchId?: string;
  pspFeeAmount?: string;
  settlementBatchId?: string;
  metadata?: Record<string, unknown>;
}

export interface SettlementIngestRequest {
  settlements: SettlementDTO[];
}

export interface SettlementIngestResponse {
  inserted: number;
  message: string;
}
