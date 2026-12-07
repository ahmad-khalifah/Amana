import { defineRouting } from "next-intl/routing";
import { DEFAULT_LOCALE, LOCALES } from "@/lib/i18n/config";

/**
 * Language lives in a cookie and on the profile, not in the URL (ADR-0006).
 * The proxy rewrites each request to an internal /[locale] segment, so pages stay
 * statically renderable per language while URLs stay clean.
 */
export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: "never",
  localeCookie: { name: "NEXT_LOCALE", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" },
});
