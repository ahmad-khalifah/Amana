import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeftRight, Plus, ReceiptText } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { CURRENCIES, isCurrencyCode } from "@/lib/money/currencies";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getWallets, listTransactions } from "@/features/wallet/queries";
import { getPreferences } from "@/features/settings/queries";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { MoneyAmount } from "@/components/brand/MoneyAmount";
import { TransactionRow } from "@/components/wallet/TransactionRow";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";

/** Wallet detail (spec 4.5): balance, currency details, demo disclosure, wallet activity. The URL segment is only known at request time, so the whole page (shell included) streams. */
export default function Page({ params }: PageProps<"/[locale]/wallet/[currency]">) {
  return (
    <Suspense fallback={<Skeleton className="m-5 h-64" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[locale]/wallet/[currency]">["params"] }) {
  setRequestLocale((await params).locale as AppLocale);
  const { currency } = await params;
  if (!isCurrencyCode(currency)) notFound();
  await requireCompletedViewer();
  const [wallets, activity, t, th, ta, prefs] = await Promise.all([
    getWallets(),
    listTransactions({ currency, limit: 20 }),
    getTranslations("wallet"),
    getTranslations("ui.states"),
    getTranslations("ui.actions"),
    getPreferences(),
  ]);
  const wallet = wallets.find((w) => w.currency === currency);
  if (!wallet) notFound();

  return (
    <AppShell active="wallet">
      <PageHeader title={t(`names.${currency}`)} />
      <div className="flex flex-col gap-6 px-5 pb-10 md:px-8">
        <Card className="flex flex-col gap-4 bg-primary text-primary-foreground">
          <p className="text-4xl font-semibold" data-testid="wallet-balance">
            <MoneyAmount minor={wallet.balanceMinor} currency={currency} masked={prefs.hideBalances} />
          </p>
          {currency === "NGN" ? (
            <Button asChild variant="accent" className="self-start">
              <Link href="/wallet/NGN/add">
                <Plus aria-hidden />
                {t("add.title")}
              </Link>
            </Button>
          ) : (
            <div className="flex flex-col items-start gap-3">
              <p className="text-sm text-[#d3ded8]">{t("sarByExchange")}</p>
              <Button asChild variant="accent">
                <Link href="/exchange">
                  <ArrowLeftRight aria-hidden className="rtl:-scale-x-100" />
                  {ta("exchange")}
                </Link>
              </Button>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="mb-2 text-lg font-semibold">{t("details")}</h2>
          <dl className="flex flex-col divide-y divide-border">
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted-foreground">{t("code")}</dt>
              <dd className="font-medium">{currency}</dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted-foreground">{t("decimals")}</dt>
              <dd className="tabular font-medium">{CURRENCIES[currency].minorUnit}</dd>
            </div>
          </dl>
          <p className="mt-3 text-sm text-muted-foreground">{t("disclosure")}</p>
        </Card>

        <section aria-labelledby="activity-heading" className="flex flex-col gap-2">
          <h2 id="activity-heading" className="text-lg font-semibold">
            {t("activity")}
          </h2>
          <Card className="py-1">
            {activity.length ? (
              <ul className="divide-y divide-border">
                {activity.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} currency={currency} />
                ))}
              </ul>
            ) : (
              <EmptyState icon={<ReceiptText />} title={th("emptyTitle")} body={th("emptyBody")} />
            )}
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
