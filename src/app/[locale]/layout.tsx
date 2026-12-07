import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { directionOf } from "@/lib/i18n/config";
import { DemoBanner } from "@/components/brand/DemoBanner";
import "../globals.css";

export const metadata: Metadata = {
  title: "Amana",
  description: "Cross-border money for African travellers.",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale} dir={directionOf(locale)} className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-ivory text-cedar">
        <NextIntlClientProvider>
          <DemoBanner />
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
