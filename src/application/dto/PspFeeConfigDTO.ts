export interface PspFeeConfigDTO {
  id?: string;
  pspName: string;
  feeType: string;
  feeValue: string;
  flatFee?: string;
  tieredRules?: Array<{
    minAmount: string;
    maxAmount: string;
    rate: string;
    flatFee?: string;
  }>;
  currency: string;
  isActive?: boolean;
}
