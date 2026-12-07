import { minorUnitOf, type CurrencyCode } from "./currencies";
import { parseRate, RATE_SCALE } from "@/services/fx/quote";

/**
 * Display-only estimate of an amount in another currency, using a demo rate quoted as
 * "units of `quote` per one unit of `base`". Rounds down. Never used to move money.
 */
export function estimateInBase(minorInQuote: bigint, base: CurrencyCode, quote: CurrencyCode, rate: string): bigint {
  const scaled = parseRate(rate);
  const expDiff = minorUnitOf(base) - minorUnitOf(quote);
  const numerator = minorInQuote * 10n ** BigInt(RATE_SCALE) * (expDiff > 0 ? 10n ** BigInt(expDiff) : 1n);
  const denominator = scaled * (expDiff < 0 ? 10n ** BigInt(-expDiff) : 1n);
  return numerator / denominator;
}
