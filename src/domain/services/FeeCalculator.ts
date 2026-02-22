import Decimal from 'decimal.js';
import { Money } from '../value-objects/Money.js';

export enum FeeType {
  PERCENTAGE = 'PERCENTAGE',
  FLAT = 'FLAT',
  MIXED = 'MIXED',
  TIERED = 'TIERED',
}

export interface TieredRule {
  minAmount: string;
  maxAmount: string;
  rate: string;
  flatFee?: string;
}

export interface FeeConfiguration {
  pspName: string;
  feeType: FeeType;
  feeValue: string;  // percentage rate for PERCENTAGE/MIXED
  flatFee?: string;   // flat amount for FLAT/MIXED
  tieredRules?: TieredRule[];
  currency: string;
}

export interface FeeValidationResult {
  isValid: boolean;
  difference: Money;
  percentDiff: number;
}

export class FeeCalculator {
  calculateFee(amount: Money, config: FeeConfiguration): Money {
    switch (config.feeType) {
      case FeeType.PERCENTAGE:
        return this.calculatePercentageFee(amount, config.feeValue);

      case FeeType.FLAT:
        return new Money(config.flatFee || '0', amount.currency);

      case FeeType.MIXED:
        return this.calculateMixedFee(amount, config.feeValue, config.flatFee || '0');

      case FeeType.TIERED:
        return this.calculateTieredFee(amount, config.tieredRules || [], config.currency);

      default:
        throw new Error(`Unknown fee type: ${config.feeType}`);
    }
  }

  calculateExpectedSettlement(amount: Money, config: FeeConfiguration): Money {
    const fee = this.calculateFee(amount, config);
    return amount.subtract(fee);
  }

  validateSettlement(
    expected: Money,
    actual: Money,
    tolerancePercent: number,
  ): FeeValidationResult {
    const difference = expected.subtract(actual);
    const percentDiff = expected.percentageDifference(actual);
    const isValid = percentDiff <= tolerancePercent;

    return { isValid, difference, percentDiff };
  }

  private calculatePercentageFee(amount: Money, rate: string): Money {
    const pct = new Decimal(rate).div(100);
    return amount.multiply(pct);
  }

  private calculateMixedFee(amount: Money, rate: string, flatFee: string): Money {
    const percentagePart = this.calculatePercentageFee(amount, rate);
    const flatPart = new Money(flatFee, amount.currency);
    return percentagePart.add(flatPart);
  }

  private calculateTieredFee(
    amount: Money,
    tiers: TieredRule[],
    currency: string,
  ): Money {
    const amountValue = amount.toDecimal();

    for (const tier of tiers) {
      const min = new Decimal(tier.minAmount);
      const max = new Decimal(tier.maxAmount);

      if (amountValue.gte(min) && amountValue.lte(max)) {
        const percentageFee = amount.multiply(new Decimal(tier.rate).div(100));
        if (tier.flatFee) {
          return percentageFee.add(new Money(tier.flatFee, currency));
        }
        return percentageFee;
      }
    }

    // Default: use last tier if amount exceeds all ranges
    if (tiers.length > 0) {
      const lastTier = tiers[tiers.length - 1];
      const percentageFee = amount.multiply(new Decimal(lastTier.rate).div(100));
      if (lastTier.flatFee) {
        return percentageFee.add(new Money(lastTier.flatFee, currency));
      }
      return percentageFee;
    }

    return Money.zero(currency);
  }
}
