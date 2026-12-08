import { Suspense, use } from "react";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getWallets } from "@/features/wallet/queries";
import { getExchangeTerms } from "@/features/exchange/queries";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { ExchangeForm } from "@/components/exchange/ExchangeForm";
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
          <ExchangeForm
            rate={terms.rate}
            feeFixedMinor={terms.feeFixedMinor}
            feePercentBps={terms.feePercentBps}
            balanceMinor={naira.toString()}
          />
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
