import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { directionOf } from "@/lib/i18n/config";
import { DemoBanner } from "@/components/brand/DemoBanner";
import { Toaster } from "@/components/ui/toaster";
// Self-hosted variable fonts (no request to Google): Inter for text, Urbanist for display, Readex Pro for Arabic.
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/urbanist/wght.css";
import "@fontsource-variable/readex-pro/wght.css";
import "../globals.css";

export const metadata: Metadata = {
  title: "JAKAH",
  description: "Cross-border money for African travellers.",
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#2b1b14",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const dir = directionOf(locale);

  return (
    <html lang={locale} dir={dir} className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <NextIntlClientProvider>
          <DemoBanner />
          {children}
          <Toaster dir={dir} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
