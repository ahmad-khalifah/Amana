/**
 * Currencies Amana supports. Mirrors public.currencies in the database.
 * minorUnit = number of decimal places (NGN 2 = kobo, SAR 2 = halala).
 * Never assume 2: GCC currencies such as KWD and BHD use 3.
 */
export const CURRENCIES = {
  NGN: { code: "NGN", minorUnit: 2 },
  SAR: { code: "SAR", minorUnit: 2 },
} as const;

export type CurrencyCode = keyof typeof CURRENCIES;
export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];

export function isCurrencyCode(value: string): value is CurrencyCode {
  return Object.prototype.hasOwnProperty.call(CURRENCIES, value);
}

export function minorUnitOf(code: CurrencyCode): number {
  return CURRENCIES[code].minorUnit;
}
