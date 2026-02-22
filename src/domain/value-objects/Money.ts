import Decimal from 'decimal.js';

export class Money {
  private readonly value: Decimal;
  public readonly currency: string;

  constructor(amount: string | number | Decimal, currency: string) {
    this.value = new Decimal(amount);
    this.currency = currency;
  }

  add(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.value.plus(other.value), this.currency);
  }

  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.value.minus(other.value), this.currency);
  }

  multiply(factor: number | string | Decimal): Money {
    return new Money(this.value.times(factor), this.currency);
  }

  abs(): Money {
    return new Money(this.value.abs(), this.currency);
  }

  percentageDifference(other: Money): number {
    this.assertSameCurrency(other);
    if (this.value.isZero()) return other.value.isZero() ? 0 : 100;
    return this.value.minus(other.value).abs().div(this.value).times(100).toNumber();
  }

  equals(other: Money): boolean {
    this.assertSameCurrency(other);
    return this.value.eq(other.value);
  }

  isGreaterThan(other: Money): boolean {
    this.assertSameCurrency(other);
    return this.value.gt(other.value);
  }

  isLessThan(other: Money): boolean {
    this.assertSameCurrency(other);
    return this.value.lt(other.value);
  }

  isZero(): boolean {
    return this.value.isZero();
  }

  isNegative(): boolean {
    return this.value.isNegative();
  }

  toNumber(): number {
    return this.value.toNumber();
  }

  toString(): string {
    return this.value.toFixed(2);
  }

  toDecimal(): Decimal {
    return this.value;
  }

  static zero(currency: string): Money {
    return new Money('0', currency);
  }

  private assertSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new Error(`Currency mismatch: ${this.currency} vs ${other.currency}`);
    }
  }
}
