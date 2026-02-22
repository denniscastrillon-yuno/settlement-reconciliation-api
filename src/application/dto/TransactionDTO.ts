export interface TransactionDTO {
  id?: string;
  externalId: string;
  customerId: string;
  customerReference?: string;
  amount: string;
  currency: string;
  pspName: string;
  status: string;
  createdAt?: string;
  processedAt?: string;
  metadata?: Record<string, unknown>;
}

export interface TransactionIngestRequest {
  transactions: TransactionDTO[];
}

export interface TransactionIngestResponse {
  inserted: number;
  message: string;
}
