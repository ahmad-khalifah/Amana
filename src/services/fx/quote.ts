/**
 * Exchange quote maths, identical to public.create_exchange_quote() in the database.
 * The database is authoritative; this copy lets the confirm screen preview the same numbers
 * and lets unit tests pin the rounding rules.
 *
 *   fee_minor         = fixed_minor + floor(source * percent_bps / 10000)
 *   total_debit_minor = source + fee
 *   destination_minor = floor(source * rate * 10^(quote_exp - base_exp))
 *
 * rate = units of quote currency per ONE unit of base currency, as a decimal string.
 */
import { minorUnitOf, type CurrencyCode } from "@/lib/money/currencies";

export const RATE_SCALE = 12;
const RATE_FACTOR = 10n ** BigInt(RATE_SCALE);

export class QuoteError extends Error {
  constructor(public readonly code: "invalid_rate" | "invalid_amount" | "invalid_fee" | "amount_too_small") {
    super(code);
    this.name = "QuoteError";
  }
}

/** "0.0025" -> 2500000000n (rate scaled by 10^12). Matches numeric(24,12) in the database. */
export function parseRate(rate: string): bigint {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(rate.trim());
  if (!m) throw new QuoteError("invalid_rate");
  const fraction = m[2] ?? "";
  if (fraction.length > RATE_SCALE) throw new QuoteError("invalid_rate");
  const scaled = BigInt(m[1]) * RATE_FACTOR + BigInt(fraction.padEnd(RATE_SCALE, "0") || "0");
  if (scaled <= 0n) throw new QuoteError("invalid_rate");
  return scaled;
}

export interface QuoteInput {
  base: CurrencyCode;
  quote: CurrencyCode;
  sourceMinor: bigint;
  rate: string;
  feeFixedMinor: bigint;
  feePercentBps: number;
}

export interface QuoteAmounts {
  feeMinor: bigint;
  totalDebitMinor: bigint;
  destinationMinor: bigint;
}

export function computeQuote(input: QuoteInput): QuoteAmounts {
  const { sourceMinor, feeFixedMinor, feePercentBps } = input;
  if (sourceMinor <= 0n) throw new QuoteError("invalid_amount");
  if (feeFixedMinor < 0n || !Number.isInteger(feePercentBps) || feePercentBps < 0 || feePercentBps > 10000) {
    throw new QuoteError("invalid_fee");
  }

  const feeMinor = feeFixedMinor + (sourceMinor * BigInt(feePercentBps)) / 10000n;
  const expDiff = minorUnitOf(input.quote) - minorUnitOf(input.base);
  const numerator = sourceMinor * parseRate(input.rate) * (expDiff > 0 ? 10n ** BigInt(expDiff) : 1n);
  const denominator = RATE_FACTOR * (expDiff < 0 ? 10n ** BigInt(-expDiff) : 1n);
  // Both operands are positive, so BigInt division truncates toward zero = floor.
  const destinationMinor = numerator / denominator;
  if (destinationMinor <= 0n) throw new QuoteError("amount_too_small");

  return { feeMinor, totalDebitMinor: sourceMinor + feeMinor, destinationMinor };
}

/** "0.002500000000" -> "0.0025" for display. Leaves the value exact; only trailing zeros go. */
export function displayRate(rate: string): string {
  const s = rate.trim();
  return s.includes(".") ? s.replace(/\.?0+$/, "") : s;
}

/**
 * How much base currency one unit of the quote currency costs, in base minor units, rounded
 * half up: rate "0.0025" (SAR per NGN) -> 40000n kobo, shown as "1 SAR ≈ ₦400.00".
 * For display only; quotes and postings always use the exact rate above.
 */
export function quoteUnitInBaseMinor(rate: string, base: CurrencyCode): bigint {
  const scaled = parseRate(rate);
  const numerator = RATE_FACTOR * 10n ** BigInt(minorUnitOf(base));
  return (2n * numerator + scaled) / (2n * scaled);
}
