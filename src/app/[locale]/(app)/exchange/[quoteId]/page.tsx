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
import { displayRate, quoteUnitInBaseMinor } from "@/services/fx/quote";
import { formatMoney } from "@/lib/money/money";
import { ExchangePanel, ExchangePanels } from "@/components/exchange/CurrencyChip";
import { QuoteReview } from "@/components/exchange/QuoteReview";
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
    <div className={strong ? "flex items-center justify-between gap-4 border-t border-border pt-2.5 text-base font-semibold" : "flex items-start justify-between gap-4"}>
      <dt className={strong ? undefined : "text-muted-foreground"}>{label}</dt>
      <dd className="flex flex-col items-end text-end font-medium">{children}</dd>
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

  const big = "block truncate font-display text-[2rem] font-medium leading-tight tracking-tight";

  return (
    <AppShell active="wallet">
      <PageHeader title={t("review.title")} back={{ href: "/exchange", label: t("title") }} />
      <div className="flex max-w-md flex-col gap-5 px-5 pb-10 md:px-8">
        <div className="flex flex-col gap-4" data-testid="quote">
          <ExchangePanels
            pay={
              <ExchangePanel currency={quote.base} header={<span>{t("youPay")}</span>}>
                <MoneyAmount minor={quote.totalDebitMinor} currency={quote.base} className={big} />
              </ExchangePanel>
            }
            get={
              <ExchangePanel currency={quote.quote} header={<span>{t("youGet")}</span>}>
                <MoneyAmount minor={quote.destinationMinor} currency={quote.quote} className={`${big} text-interactive`} />
              </ExchangePanel>
            }
          />
          <dl className="flex flex-col gap-2.5 px-1 text-sm">
            <Row label={t("from")}>
              <MoneyAmount minor={quote.sourceMinor} currency={quote.base} />
            </Row>
            <Row label={t("fee")}>
              <MoneyAmount minor={quote.feeMinor} currency={quote.base} />
            </Row>
            <Row label={t("rate")}>
              <bdi className="tabular">
                {t("rateFriendly", { amount: formatMoney(quoteUnitInBaseMinor(quote.rate, quote.base), quote.base, locale as AppLocale) })}
              </bdi>
              <bdi dir="ltr" className="tabular text-xs text-muted-foreground">
                1 {quote.base} = {displayRate(quote.rate)} {quote.quote}
              </bdi>
            </Row>
            <Row label={t("review.balanceAfter")}>
              <MoneyAmount minor={naira - quote.totalDebitMinor} currency={quote.base} />
            </Row>
            <Row label={t("total")} strong>
              <MoneyAmount minor={quote.totalDebitMinor} currency={quote.base} />
            </Row>
          </dl>
        </div>
        <QuoteReview quoteId={quote.id} secondsLeft={quote.secondsLeft} idempotencyKey={idempotencyKey} />
        <p className="text-sm text-muted-foreground">{t("review.note")}</p>
      </div>
    </AppShell>
  );
}
