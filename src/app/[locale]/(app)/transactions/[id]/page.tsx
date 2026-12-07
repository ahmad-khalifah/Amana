import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LifeBuoy } from "lucide-react";
import { getFormatter, getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { formatMoney } from "@/lib/money/money";
import { isCurrencyCode } from "@/lib/money/currencies";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getTransaction } from "@/features/wallet/queries";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { MoneyAmount } from "@/components/brand/MoneyAmount";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";
import { FormMessage } from "@/components/forms/FormParts";
import { displayRate } from "@/services/fx/quote";
import { describeTransaction } from "@/components/wallet/TransactionRow";
import { CopyButton } from "@/components/wallet/CopyButton";

/** Transaction details (spec 4.8): reference, type, amount, currency, date and time, status, description. The URL segment is only known at request time, so the whole page (shell included) streams. */
export default function Page({ params, searchParams }: PageProps<"/[locale]/transactions/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="m-5 h-96" />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-end font-medium">{children}</dd>
    </div>
  );
}

async function Content({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/transactions/[id]">["params"];
  searchParams: PageProps<"/[locale]/transactions/[id]">["searchParams"];
}) {
  setRequestLocale((await params).locale as AppLocale);
  const { id } = await params;
  const { added, exchanged, paid } = await searchParams;
  await requireCompletedViewer();
  const tx = await getTransaction(id);
  if (!tx) notFound();

  const [t, tc, format, locale] = await Promise.all([
    getTranslations("transactions"),
    getTranslations(),
    getFormatter(),
    getLocale() as Promise<AppLocale>,
  ]);
  type Translate = Parameters<typeof describeTransaction>[0];
  const description = describeTransaction(tc as unknown as Translate, tx);
  const p = tx.descriptionParams;
  const isExchange = tx.type === "exchange" && isCurrencyCode(p.from ?? "") && isCurrencyCode(p.to ?? "");

  return (
    <AppShell active="transactions">
      <PageHeader title={t("detail.title")} />
      <div className="flex max-w-2xl flex-col gap-6 px-5 pb-10 md:px-8">
        {added === "1" ? <FormMessage tone="info">{t("detail.added")}</FormMessage> : null}
        {exchanged === "1" ? <FormMessage tone="info">{t("detail.exchanged")}</FormMessage> : null}
        {paid === "1" ? <FormMessage tone="info">{t("detail.paid")}</FormMessage> : null}

        <Card className="flex flex-col items-center gap-3 py-8 text-center">
          <p className="text-base text-muted-foreground">{description}</p>
          <div className="flex flex-col items-center gap-1">
            {tx.movements.map((m) => (
              <MoneyAmount key={m.currency} minor={m.netMinor} currency={m.currency} signed className="text-3xl font-semibold" />
            ))}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <StatusBadge status={tx.status} />
            <Badge tone="neutral">{t("detail.demo")}</Badge>
          </div>
        </Card>

        <Card>
          <dl className="flex flex-col divide-y divide-border" data-testid="receipt">
            <Row label={t("detail.reference")}>
              <span className="flex flex-col items-end">
                <bdi dir="ltr" className="font-mono text-sm" data-testid="reference">
                  {tx.reference}
                </bdi>
                <CopyButton value={tx.reference} label={t("detail.copy")} copiedLabel={t("detail.copied")} />
              </span>
            </Row>
            <Row label={t("detail.type")}>{t(`types.${tx.type}`)}</Row>
            <Row label={t("detail.amount")}>
              <MoneyAmount minor={tx.primaryAmountMinor} currency={tx.primaryCurrency} />
            </Row>
            <Row label={t("detail.currency")}>{tx.primaryCurrency}</Row>
            {isExchange ? (
              <>
                <Row label={t("detail.received")}>
                  <bdi dir="ltr" className="tabular">
                    {formatMoney(BigInt(p.destination_amount_minor ?? "0"), p.to as "SAR", locale)}
                  </bdi>
                </Row>
                <Row label={t("detail.fee")}>
                  <bdi dir="ltr" className="tabular">
                    {formatMoney(BigInt(p.fee_minor ?? "0"), p.from as "NGN", locale)}
                  </bdi>
                </Row>
                <Row label={t("detail.rate")}>
                  <bdi dir="ltr" className="tabular">
                    1 {p.from} = {displayRate(p.rate ?? "")} {p.to}
                  </bdi>
                </Row>
              </>
            ) : null}
            {tx.type === "card_payment" && p.card_last4 && p.card_id ? (
              <Row label={t("detail.card")}>
                <Link href={`/cards/${p.card_id}`} className="text-interactive underline">
                  <bdi dir="ltr" className="tabular">
                    •••• {p.card_last4}
                  </bdi>
                </Link>
              </Row>
            ) : null}
            <Row label={t("detail.date")}>
              {format.dateTime(new Date(tx.createdAt), { dateStyle: "long", timeStyle: "short", timeZoneName: "short" })}
            </Row>
            <Row label={t("detail.status")}>
              <StatusBadge status={tx.status} />
            </Row>
          </dl>
          <p className="mt-3 text-sm text-muted-foreground">{t("detail.demoNote")}</p>
        </Card>
        <Link
          href={`/support/new?category=transaction_issue&transaction=${tx.id}`}
          className="inline-flex min-h-11 items-center gap-2 self-start text-base font-semibold text-interactive underline"
          data-testid="report-problem"
        >
          <LifeBuoy aria-hidden className="size-5" />
          {tc("support.report")}
        </Link>
      </div>
    </AppShell>
  );
}
