import { Suspense, use } from "react";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowDown } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getWallets } from "@/features/wallet/queries";
import { getExchangeTerms } from "@/features/exchange/queries";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { MoneyAmount } from "@/components/brand/MoneyAmount";
import { displayRate } from "@/services/fx/quote";
import { ExchangeForm } from "@/components/exchange/ExchangeForm";
import { Card } from "@/components/ui/card";
import { ErrorState, Skeleton } from "@/components/ui/feedback";

/** Exchange naira to riyal (spec 4.6), step 1: amount and live estimate. */
export default function ExchangePage({ params }: PageProps<"/[locale]/exchange">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <AppShell active="wallet">
      <Suspense fallback={<Skeleton className="mx-5 mt-6 h-96" />}>
        <Content />
      </Suspense>
    </AppShell>
  );
}

async function Content() {
  await requireCompletedViewer();
  const [wallets, terms, t, ta] = await Promise.all([
    getWallets(),
    getExchangeTerms("NGN", "SAR"),
    getTranslations("exchange"),
    getTranslations("ui.actions"),
  ]);
  const naira = wallets.find((w) => w.currency === "NGN")?.balanceMinor ?? 0n;

  return (
    <>
      <PageHeader title={t("title")} />
      <div className="flex max-w-md flex-col gap-5 px-5 pb-10 md:px-8">
        {terms ? (
          <>
            <Card className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">{t("fromWallet")}</p>
              <p className="text-base">
                {t.rich("available", { amount: () => <MoneyAmount minor={naira} currency="NGN" className="font-semibold" /> })}
              </p>
              <ArrowDown aria-hidden className="size-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">{t("toWallet")}</p>
              <p className="text-sm text-muted-foreground">
                {t("rate")}:{" "}
                <bdi dir="ltr" className="tabular font-medium text-foreground" data-testid="rate">
                  1 NGN = {displayRate(terms.rate)} SAR
                </bdi>
              </p>
            </Card>
            <ExchangeForm
              rate={terms.rate}
              feeFixedMinor={terms.feeFixedMinor}
              feePercentBps={terms.feePercentBps}
              balanceMinor={naira.toString()}
            />
          </>
        ) : (
          <ErrorState
            title={t("errors.rateUnavailable")}
            body={t("note")}
            action={
              <Link href="/home" className="font-semibold text-interactive underline">
                {ta("close")}
              </Link>
            }
          />
        )}
      </div>
    </>
  );
}
