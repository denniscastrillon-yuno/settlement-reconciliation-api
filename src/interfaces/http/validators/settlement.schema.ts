import { z } from 'zod';

export const SettlementSchema = z.object({
  transactionReference: z.string().min(1, 'transactionReference is required'),
  pspName: z.string().min(1, 'pspName is required'),
  settlementAmount: z.string().regex(/^\d+(\.\d{1,2})?$/, 'settlementAmount must be a valid decimal string'),
  currency: z.enum(['NGN', 'KES', 'ZAR', 'USD']),
  settledAt: z.string().datetime(),
  pspBatchId: z.string().optional(),
  pspFeeAmount: z.string().optional(),
  settlementBatchId: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const SettlementIngestSchema = z.object({
  settlements: z.array(SettlementSchema).min(1, 'At least one settlement required').max(1000, 'Maximum 1000 settlements per batch'),
});

export type SettlementInput = z.infer<typeof SettlementSchema>;
export type SettlementIngestInput = z.infer<typeof SettlementIngestSchema>;
