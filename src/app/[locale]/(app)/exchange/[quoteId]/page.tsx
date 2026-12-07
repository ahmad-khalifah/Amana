import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getWallets } from "@/features/wallet/queries";
import { getQuote } from "@/features/exchange/queries";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { MoneyAmount } from "@/components/brand/MoneyAmount";
import { displayRate } from "@/services/fx/quote";
import { QuoteReview } from "@/components/exchange/QuoteReview";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";

/** Exchange step 2: the binding quote, its expiry, and confirmation. The URL segment is only known at request time, so the whole page streams. */
export default function Page({ params }: PageProps<"/[locale]/exchange/[quoteId]">) {
  return (
    <Suspense fallback={<Skeleton className="m-5 h-96" />}>
      <Content params={params} />
    </Suspense>
  );
}

function Row({ label, children, strong }: { label: string; children: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className={strong ? "font-semibold" : "text-muted-foreground"}>{label}</dt>
      <dd className={strong ? "text-lg font-semibold" : "font-medium"}>{children}</dd>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/[locale]/exchange/[quoteId]">["params"] }) {
  const { locale, quoteId } = await params;
  setRequestLocale(locale as AppLocale);
  await requireCompletedViewer();
  const [quote, wallets, t] = await Promise.all([getQuote(quoteId), getWallets(), getTranslations("exchange")]);
  if (!quote) notFound();
  // A used quote has nothing left to confirm: show its receipt.
  if (quote.transactionId) redirect(`/transactions/${quote.transactionId}`);

  const naira = wallets.find((w) => w.currency === quote.base)?.balanceMinor ?? 0n;
  // A fresh key per rendered confirmation: a double tap or retry posts once (ADR-0007).
  const idempotencyKey = `fx-${randomUUID()}`;

  return (
    <AppShell active="wallet">
      <PageHeader title={t("review.title")} />
      <div className="flex max-w-md flex-col gap-5 px-5 pb-10 md:px-8">
        <Card>
          <dl className="flex flex-col divide-y divide-border" data-testid="quote">
            <Row label={t("from")}>
              <MoneyAmount minor={quote.sourceMinor} currency={quote.base} />
            </Row>
            <Row label={t("fee")}>
              <MoneyAmount minor={quote.feeMinor} currency={quote.base} />
            </Row>
            <Row label={t("total")}>
              <MoneyAmount minor={quote.totalDebitMinor} currency={quote.base} />
            </Row>
            <Row label={t("rate")}>
              <bdi dir="ltr" className="tabular">
                1 {quote.base} = {displayRate(quote.rate)} {quote.quote}
              </bdi>
            </Row>
            <Row label={t("receive")} strong>
              <MoneyAmount minor={quote.destinationMinor} currency={quote.quote} />
            </Row>
            <Row label={t("review.balanceAfter")}>
              <MoneyAmount minor={naira - quote.totalDebitMinor} currency={quote.base} />
            </Row>
          </dl>
        </Card>
        <QuoteReview quoteId={quote.id} secondsLeft={quote.secondsLeft} idempotencyKey={idempotencyKey} />
        <p className="text-sm text-muted-foreground">{t("review.note")}</p>
      </div>
    </AppShell>
  );
}
