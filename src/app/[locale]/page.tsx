import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import type { AppLocale } from "@/lib/i18n/config";

/** Placeholder home. Customer screens are built from Phase 3 onwards. */
export default function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = use(params);
  setRequestLocale(locale as AppLocale);
  const t = useTranslations("common");

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 px-6 py-16">
      <h1 className="text-4xl font-medium tracking-wide text-emerald">{t("home.title")}</h1>
      <p className="text-start text-lg leading-relaxed">{t("home.foundation")}</p>
    </main>
  );
}
