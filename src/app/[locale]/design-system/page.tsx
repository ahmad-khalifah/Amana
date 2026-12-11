import { notFound } from "next/navigation";
import { use } from "react";
import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { ArrowLeftRight, Plus, ReceiptText, WifiOff } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { isDemoEnvironment } from "@/lib/env";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { MoneyAmount } from "@/components/brand/MoneyAmount";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { LogoSymbol } from "@/components/brand/Logo";
import { InteractiveExamples } from "./InteractiveExamples";

/**
 * Living reference for Phase 2. Available outside production only.
 * Switch the language in the side rail (desktop) to check every language and right-to-left Arabic.
 */
export default function DesignSystemPage({ params }: PageProps<"/[locale]/design-system">) {
  const { locale } = use(params);
  setRequestLocale(locale as AppLocale);
  if (!isDemoEnvironment()) notFound();

  const t = useTranslations("ui");
  const tc = useTranslations("common");

  return (
    <AppShell active="home">
      <PageHeader title={t("designSystem.title")} action={<Badge tone="demo">{tc("demo.banner")}</Badge>} />
      <main className="flex flex-col gap-10 px-5 pb-12 md:px-8">
        <p className="max-w-2xl text-base text-muted-foreground">{t("designSystem.intro")}</p>

        <Section title={t("designSystem.cards")}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-primary p-5 text-primary-foreground">
              <LogoSymbol tone="reversed" small className="absolute -bottom-12 -end-8 h-40 opacity-10" />
              <p className="text-sm text-[#c9b8a6]">{t("designSystem.balanceLabel")}</p>
              <p className="mt-1 text-4xl font-semibold">
                <MoneyAmount minor={425000n} currency="SAR" />
              </p>
              <div className="mt-5 flex gap-3">
                <Button variant="accent" size="sm">
                  <Plus aria-hidden />
                  {t("actions.addMoney")}
                </Button>
                <Button variant="secondary" size="sm" className="border-sand text-sand hover:bg-white/10">
                  <ArrowLeftRight aria-hidden />
                  {t("actions.exchange")}
                </Button>
              </div>
            </div>
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{t("nav.transactions")}</CardTitle>
                  <CardDescription>AMN-261207-3E50A475</CardDescription>
                </div>
                <StatusBadge status="successful" />
              </CardHeader>
              <ul className="flex flex-col divide-y divide-border">
                <Row label="Demo NGN" amount={<MoneyAmount minor={50000000n} currency="NGN" signed />} />
                <Row label="NGN → SAR" amount={<MoneyAmount minor={-10100000n} currency="NGN" signed />} />
                <Row label="NGN → SAR" amount={<MoneyAmount minor={25000n} currency="SAR" signed />} />
              </ul>
            </Card>
          </div>
        </Section>

        <Section title={t("designSystem.statuses")}>
          <div className="flex flex-wrap gap-3">
            <StatusBadge status="pending" />
            <StatusBadge status="successful" />
            <StatusBadge status="failed" />
            <StatusBadge status="reversed" />
          </div>
        </Section>

        <Section title={t("designSystem.buttons")}>
          <div className="flex flex-wrap gap-3">
            <Button>{t("actions.continue")}</Button>
            <Button variant="secondary">{t("actions.cancel")}</Button>
            <Button variant="accent">{t("actions.addMoney")}</Button>
            <Button variant="ghost">{t("actions.close")}</Button>
            <Button variant="danger">{t("actions.confirm")}</Button>
            <Button disabled>{t("actions.save")}</Button>
          </div>
        </Section>

        <InteractiveExamples />

        <Section title={t("designSystem.states")}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card>
              <EmptyState icon={<ReceiptText />} title={t("states.emptyTitle")} body={t("states.emptyBody")} />
            </Card>
            <Card aria-busy="true" aria-label={t("states.loading")}>
              <div className="flex flex-col gap-3 py-6">
                <Skeleton className="h-6 w-1/2" />
                <Skeleton className="h-10 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            </Card>
            <Card>
              <ErrorState
                icon={<WifiOff />}
                title={t("states.errorTitle")}
                body={t("states.errorBody")}
                reference={tc("errors.reference", { code: "E-7F3A" })}
                action={<Button variant="secondary" size="sm">{t("actions.retry")}</Button>}
              />
            </Card>
          </div>
        </Section>
      </main>
    </AppShell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, amount }: { label: string; amount: React.ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-4 py-3 text-base">
      <span>{label}</span>
      {amount}
    </li>
  );
}
