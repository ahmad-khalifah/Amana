/**
 * Language configuration. Interface language codes are separate from formatting locales:
 * money, dates and numbers use the formatting locale (ADR-0007).
 */
export const LOCALES = ["en", "ha", "yo", "ig", "ar"] as const;
export type AppLocale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: AppLocale = "en";

const FORMATTING_LOCALES: Record<AppLocale, string> = {
  en: "en-NG",
  ha: "ha-NG",
  yo: "yo-NG",
  ig: "ig-NG",
  // Gregorian calendar and Latin digits for financial data; Hijri dates are shown separately.
  ar: "ar-SA-u-ca-gregory-nu-latn",
};

/** Used when a runtime lacks locale data for ha, yo or ig (older Android WebViews). */
export const FALLBACK_FORMATTING_LOCALE = "en-NG";

export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

export function formattingLocale(locale: AppLocale): string {
  const wanted = FORMATTING_LOCALES[locale];
  return Intl.NumberFormat.supportedLocalesOf([wanted]).length > 0 ? wanted : FALLBACK_FORMATTING_LOCALE;
}

export function directionOf(locale: AppLocale): "ltr" | "rtl" {
  return locale === "ar" ? "rtl" : "ltr";
}

/** Translation namespaces; every language has one JSON file per namespace. */
export const NAMESPACES = ["common", "transactions", "ui", "auth", "onboarding", "wallet", "notifications", "exchange", "cards", "admin", "settings", "support"] as const;
