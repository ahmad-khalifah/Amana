import { getTranslations } from "next-intl/server";
import { isDemoEnvironment } from "@/lib/env";

/**
 * Shown on every screen outside production so simulated balances are never mistaken
 * for real money, including in screenshots (spec 4.4, 4.5, 10).
 */
export async function DemoBanner() {
  if (!isDemoEnvironment()) return null;
  const t = await getTranslations("common");
  return (
    <div role="status" className="bg-ochre px-4 py-2 text-center text-sm font-semibold text-cocoa-deep">
      {t("demo.banner")}
      <span className="sr-only"> — {t("demo.detail")}</span>
    </div>
  );
}
