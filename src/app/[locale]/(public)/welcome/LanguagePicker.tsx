"use client";

import { useTransition } from "react";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { LOCALES } from "@/lib/i18n/config";
import { setLanguage } from "@/features/settings/actions";
import { cn } from "@/lib/utils";

const ENDONYMS = { en: "English", ha: "Hausa", yo: "Yorùbá", ig: "Igbo", ar: "العربية" } as const;

/** Large, one-tap language choice for people new to banking apps. */
export function LanguagePicker({ label }: { label: string }) {
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <fieldset className="flex flex-col gap-3" disabled={pending}>
      <legend className="mb-3 text-base font-semibold">{label}</legend>
      <div className="grid grid-cols-2 gap-3">
        {LOCALES.map((l) => {
          const selected = l === locale;
          return (
            <button
              key={l}
              type="button"
              lang={l}
              aria-pressed={selected}
              onClick={() =>
                startTransition(async () => {
                  await setLanguage(l);
                  router.refresh();
                })
              }
              className={cn(
                "flex h-14 items-center justify-between rounded-[var(--radius-control)] border bg-surface px-4 text-start text-base font-semibold",
                selected ? "border-primary ring-2 ring-primary" : "border-border",
              )}
            >
              {ENDONYMS[l]}
              {selected ? <Check aria-hidden className="size-5 text-primary" /> : null}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
