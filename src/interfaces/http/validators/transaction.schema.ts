import { z } from 'zod';

export const TransactionSchema = z.object({
  externalId: z.string().min(1, 'externalId is required'),
  customerId: z.string().min(1, 'customerId is required'),
  customerReference: z.string().optional(),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/, 'amount must be a valid decimal string'),
  currency: z.enum(['NGN', 'KES', 'ZAR', 'USD']),
  pspName: z.string().min(1, 'pspName is required'),
  status: z.enum(['COMPLETED', 'FAILED', 'PENDING', 'REFUNDED']),
  createdAt: z.string().datetime().optional(),
  processedAt: z.string().datetime().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const TransactionIngestSchema = z.object({
  transactions: z.array(TransactionSchema).min(1, 'At least one transaction required').max(1000, 'Maximum 1000 transactions per batch'),
});

export type TransactionInput = z.infer<typeof TransactionSchema>;
export type TransactionIngestInput = z.infer<typeof TransactionIngestSchema>;
