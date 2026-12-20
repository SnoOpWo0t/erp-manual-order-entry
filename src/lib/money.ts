/**
 * Money helpers. All arithmetic is done in integer poisha (1 BDT = 100 poisha)
 * so totals never suffer from floating-point drift (0.1 + 0.2 !== 0.3).
 */

export type Poisha = number;

export function toPoisha(amount: number): Poisha {
  return Math.round(amount * 100);
}

export function fromPoisha(poisha: Poisha): number {
  return poisha / 100;
}

/** Fixed two-decimal string, suitable for NUMERIC(12,2) query parameters. */
export function toDecimalString(poisha: Poisha): string {
  return (poisha / 100).toFixed(2);
}

/** True when the value has no more than two decimal places. */
export function hasAtMostTwoDecimals(amount: number): boolean {
  return Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6;
}

const bdtFormatter = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** ৳12,34,567.50 (Bangladeshi lakh grouping). */
export function formatBDT(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  return `${sign}৳${bdtFormatter.format(Math.abs(amount))}`;
}
