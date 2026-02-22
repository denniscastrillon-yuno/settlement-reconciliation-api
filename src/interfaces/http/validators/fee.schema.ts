import { z } from 'zod';

const TieredRuleSchema = z.object({
  minAmount: z.string(),
  maxAmount: z.string(),
  rate: z.string(),
  flatFee: z.string().optional(),
});

export const FeeConfigSchema = z.object({
  pspName: z.string().min(1, 'pspName is required'),
  feeType: z.enum(['PERCENTAGE', 'FLAT', 'MIXED', 'TIERED']),
  feeValue: z.string(),
  flatFee: z.string().optional(),
  tieredRules: z.array(TieredRuleSchema).optional(),
  currency: z.enum(['NGN', 'KES', 'ZAR', 'USD']),
  isActive: z.boolean().optional(),
});

export type FeeConfigInput = z.infer<typeof FeeConfigSchema>;
