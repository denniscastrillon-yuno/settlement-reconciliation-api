import { FeeConfiguration, FeeType } from '../../domain/services/FeeCalculator.js';

export const DEFAULT_PSP_FEES: FeeConfiguration[] = [
  {
    pspName: 'FlutterwaveNG',
    feeType: FeeType.PERCENTAGE,
    feeValue: '1.4',
    currency: 'NGN',
  },
  {
    pspName: 'PaystackNG',
    feeType: FeeType.MIXED,
    feeValue: '1.5',
    flatFee: '100',
    currency: 'NGN',
  },
  {
    pspName: 'PesaPalKE',
    feeType: FeeType.PERCENTAGE,
    feeValue: '2.9',
    currency: 'KES',
  },
  {
    pspName: 'PayfastZA',
    feeType: FeeType.MIXED,
    feeValue: '2.85',
    flatFee: '2',
    currency: 'ZAR',
  },
  {
    pspName: 'YunoUSD',
    feeType: FeeType.PERCENTAGE,
    feeValue: '2.0',
    currency: 'USD',
  },
];
