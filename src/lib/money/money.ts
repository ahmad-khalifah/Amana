/**
 * Money helpers. Amounts are integers in minor units (bigint). No floating point anywhere.
 *
 *   parseAmount("1,250.50", "NGN") -> 125050n
 *   toDecimalString(125050n, "NGN") -> "1250.50"
 *   formatMoney(125050n, "NGN", "en") -> "₦1,250.50"
 */
import { minorUnitOf, type CurrencyCode } from "./currencies";
import { formattingLocale, type AppLocale } from "@/lib/i18n/config";

export class MoneyError extends Error {
  constructor(public readonly code: "invalid_amount" | "too_many_decimals" | "not_positive") {
    super(code);
    this.name = "MoneyError";
  }
}

const ARABIC_INDIC_DIGITS = /[٠-٩۰-۹]/g;

/** Converts Arabic-Indic and Extended Arabic-Indic digits to 0-9. */
function normaliseDigits(input: string): string {
  return input.replace(ARABIC_INDIC_DIGITS, (d) => String(d.charCodeAt(0) & 0xf));
}

/**
 * Parses what a person typed into a positive amount in minor units.
 * Accepts thousands separators (",", " ", Arabic "٬") and a "." or Arabic "٫" decimal mark.
 */
export function parseAmount(input: string, currency: CurrencyCode): bigint {
  const exp = minorUnitOf(currency);
  const cleaned = normaliseDigits(input.trim())
    .replace(/[,\s٬ ]/g, "")
    .replace(/٫/g, ".");

  if (!/^\d+(\.\d+)?$/.test(cleaned)) throw new MoneyError("invalid_amount");

  const [whole, fraction = ""] = cleaned.split(".");
  if (fraction.length > exp) throw new MoneyError("too_many_decimals");

  const minor = BigInt(whole) * 10n ** BigInt(exp) + BigInt(fraction.padEnd(exp, "0") || "0");
  if (minor <= 0n) throw new MoneyError("not_positive");
  return minor;
}

/** Exact decimal string for an amount in minor units, e.g. 125050n -> "1250.50". */
export function toDecimalString(minor: bigint, currency: CurrencyCode): string {
  const exp = minorUnitOf(currency);
  const negative = minor < 0n;
  const abs = negative ? -minor : minor;
  const digits = abs.toString().padStart(exp + 1, "0");
  const whole = exp === 0 ? digits : digits.slice(0, -exp);
  const fraction = exp === 0 ? "" : `.${digits.slice(-exp)}`;
  return `${negative ? "-" : ""}${whole}${fraction}`;
}

/**
 * Locale-aware currency formatting from an exact decimal string (never a float).
 * Arabic uses Latin digits and the Gregorian calendar (ADR-0007).
 */
export function formatMoney(
  minor: bigint,
  currency: CurrencyCode,
  locale: AppLocale,
  options: { signDisplay?: "auto" | "exceptZero" } = {},
): string {
  const exp = minorUnitOf(currency);
  return new Intl.NumberFormat(formattingLocale(locale), {
    style: "currency",
    currency,
    minimumFractionDigits: exp,
    maximumFractionDigits: exp,
    signDisplay: options.signDisplay ?? "auto",
  }).format(toDecimalString(minor, currency) as Intl.StringNumericLiteral);
}
