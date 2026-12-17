/**
 * Exact integer-minor-unit (paise) monetary arithmetic.
 * ₹1 = 100 paise. Never uses floating-point math for financial totals or splits.
 */

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const INR_DECIMAL_FORMATTER = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Parses a human rupee string or integer/decimal input into exact integer paise.
 * e.g. "90" -> 9000, "45.50" -> 4550, "1,250.5" -> 125050
 */
export function rupeesToPaise(input: string | number): number {
  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input < 0) return 0;
    return rupeesToPaise(input.toFixed(2));
  }
  const cleaned = input.replace(/[₹,\s]/g, '').trim();
  if (!cleaned) return 0;
  const match = /^(\d+)(?:\.(\d{0,2})\d*)?$/.exec(cleaned);
  if (!match) return 0;
  const whole = Number.parseInt(match[1], 10);
  const fracRaw = (match[2] ?? '').padEnd(2, '0');
  const frac = Number.parseInt(fracRaw, 10);
  return whole * 100 + frac;
}

export function paiseToRupeesNumber(paise: number): number {
  return Math.trunc(paise) / 100;
}

export function paiseToInputString(paise: number): string {
  const safe = Math.trunc(paise);
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  if (frac === 0) return `${sign}${whole}`;
  return `${sign}${whole}.${String(frac).padStart(2, '0')}`;
}

export function formatINR(paise: number, options?: { showDecimals?: boolean; showPlus?: boolean }): string {
  const safe = Math.trunc(paise);
  const abs = Math.abs(safe);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const prefix = safe < 0 ? '-₹' : options?.showPlus && safe > 0 ? '+₹' : '₹';

  if (options?.showDecimals) {
    const combined = `${whole}.${String(frac).padStart(2, '0')}`;
    const [w, f] = combined.split('.');
    const formattedWhole = INR_FORMATTER.format(Number(w));
    return `${prefix}${formattedWhole}.${f}`;
  }

  if (frac === 0) {
    return `${prefix}${INR_FORMATTER.format(whole)}`;
  }

  const formatted = INR_DECIMAL_FORMATTER.format(Number(`${whole}.${String(frac).padStart(2, '0')}`));
  return `${prefix}${formatted}`;
}

export function formatINRCompact(paise: number): string {
  const safe = Math.trunc(paise);
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 10_000_000) {
    const lakhs = Math.floor(abs / 100_000) / 100;
    return `${sign}₹${lakhs.toFixed(1)}L`;
  }
  if (abs >= 100_000) {
    const k = Math.floor(abs / 1_000) / 100;
    return `${sign}₹${k.toFixed(1)}k`;
  }
  return formatINR(safe);
}

export function multiplyPaise(unitPaise: number, quantity: number): number {
  return Math.trunc(unitPaise) * Math.trunc(quantity);
}

export function sumPaise(values: readonly number[]): number {
  let total = 0;
  for (const val of values) {
    total += Math.trunc(val);
  }
  return total;
}

/**
 * Splits an integer paise total across N members deterministically so the sum
 * of shares ALWAYS equals totalPaise (odd paise remainder goes +1 to earliest members).
 */
export function splitEquallyPaise(totalPaise: number, memberCount: number): number[] {
  const total = Math.trunc(totalPaise);
  if (memberCount <= 0) return [];
  const base = Math.floor(total / memberCount);
  const remainder = total - base * memberCount;
  return Array.from({ length: memberCount }, (_, idx) => (idx < remainder ? base + 1 : base));
}

export function calcPercentage(partPaise: number, totalPaise: number): number {
  if (totalPaise <= 0) return 0;
  return Math.round((Math.trunc(partPaise) * 100) / Math.trunc(totalPaise));
}
