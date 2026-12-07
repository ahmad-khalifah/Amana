"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { LOCALES } from "@/lib/i18n/config";
import { setLanguage } from "@/features/settings/actions";

/** Each language is listed in its own script, so people can find theirs whatever is showing. */
const ENDONYMS = { en: "English", ha: "Hausa", yo: "Yorùbá", ig: "Igbo", ar: "العربية" } as const;

export function LanguageSwitcher({ className }: { className?: string }) {
  const t = useTranslations("common.language");
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <label className={className}>
      <span className="sr-only">{t("label")}</span>
      <span className="relative inline-flex items-center">
        <Languages aria-hidden className="pointer-events-none absolute start-3 size-5 text-muted-foreground" />
        <select
          value={locale}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.value;
            startTransition(async () => {
              await setLanguage(next);
              router.refresh();
            });
          }}
          className="h-11 appearance-none rounded-full border border-border bg-surface ps-10 pe-4 text-sm font-medium"
        >
          {LOCALES.map((l) => (
            <option key={l} value={l} lang={l}>
              {ENDONYMS[l]}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}
