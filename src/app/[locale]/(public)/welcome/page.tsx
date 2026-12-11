import { use } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { LogoSymbol } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { LanguagePicker } from "./LanguagePicker";

/** Onboarding steps 1 and 2: welcome and language. */
export default function Welcome({ params }: PageProps<"/[locale]/welcome">) {
  setRequestLocale(use(params).locale as AppLocale);
  const t = useTranslations("auth.welcome");

  return (
    <main className="flex flex-1 flex-col">
      <section className="relative overflow-hidden bg-primary px-6 pb-10 pt-12 text-primary-foreground">
        <LogoSymbol tone="reversed" small className="absolute -bottom-16 -end-10 h-64 opacity-10" />
        <div className="relative mx-auto flex max-w-md flex-col gap-5">
          <LogoSymbol tone="reversed" className="h-14" />
          <h1 className="text-3xl font-semibold leading-tight">{t("title")}</h1>
          <p className="text-lg text-[#d9ccbc]">{t("body")}</p>
        </div>
      </section>
      <section className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 py-8">
        <LanguagePicker label={t("chooseLanguage")} />
        <div className="mt-auto flex flex-col gap-3">
          <Button asChild block>
            <Link href="/sign-up">{t("createAccount")}</Link>
          </Button>
          <Button asChild variant="secondary" block>
            <Link href="/sign-in">{t("signIn")}</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
