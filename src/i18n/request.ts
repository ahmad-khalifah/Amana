import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";
import { NAMESPACES, type AppLocale } from "@/lib/i18n/config";

async function loadMessages(locale: AppLocale) {
  const entries = await Promise.all(
    NAMESPACES.map(async (ns) => [ns, (await import(`../translations/${locale}/${ns}.json`)).default] as const),
  );
  return Object.fromEntries(entries);
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  // Server-rendered dates use West Africa Time until per-device time zones arrive with the
  // transaction screens (Phase 4); receipts always show the zone.
  return { locale, messages: await loadMessages(locale), timeZone: "Africa/Lagos" };
});
