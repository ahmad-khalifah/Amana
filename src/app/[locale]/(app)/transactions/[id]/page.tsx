import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, LifeBuoy } from "lucide-react";
import { getFormatter, getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { formatMoney } from "@/lib/money/money";
import { isCurrencyCode } from "@/lib/money/currencies";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getTransaction } from "@/features/wallet/queries";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { MoneyAmount } from "@/components/brand/MoneyAmount";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { Skeleton } from "@/components/ui/feedback";
import { displayRate, quoteUnitInBaseMinor } from "@/services/fx/quote";
import { describeTransaction } from "@/components/wallet/TransactionRow";
import { CopyButton } from "@/components/wallet/CopyButton";
import { ShareButton } from "@/components/wallet/ShareButton";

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
    <div className="flex items-start justify-between gap-4 border-b-2 border-dashed border-surface-muted py-3.5 last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex flex-col items-end text-end font-semibold">{children}</dd>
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

  // The headline amount: what arrived for an exchange, otherwise the first movement.
  const hero = tx.movements.find((m) => m.netMinor > 0n && isExchange) ?? tx.movements[0];
  const others = tx.movements.filter((m) => m !== hero);
  const headline = added === "1" ? t("detail.added") : exchanged === "1" ? t("detail.exchanged") : paid === "1" ? t("detail.paid") : description;
  const fresh = added === "1" || exchanged === "1" || paid === "1";
  const shareText = t("detail.shareText", {
    description,
    amount: formatMoney(hero.netMinor < 0n ? -hero.netMinor : hero.netMinor, hero.currency, locale),
    reference: tx.reference,
  });
  const outlined = "h-13 rounded-2xl border-2 border-primary text-sm font-semibold text-primary hover:bg-surface-muted";

  return (
    <AppShell active="transactions">
      <PageHeader title={t("detail.title")} back={{ href: "/transactions", label: tc("ui.nav.transactions") }} />
      <div className="flex max-w-md flex-col gap-5 px-5 pb-10 md:px-8">
        <section className="flex flex-col gap-4 rounded-[2rem] bg-primary px-6 py-6 text-primary-foreground">
          <div className="flex items-center justify-between gap-3">
            <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-ochre text-cocoa-deep">
              <Check className="size-[1.125rem]" strokeWidth={2.6} />
            </span>
            <span className="flex gap-2">
              <StatusBadge status={tx.status} />
              <span className="rounded-full bg-ochre px-3 py-1 text-[11px] font-bold uppercase tracking-[0.04em] text-cocoa-deep">{t("detail.demo")}</span>
            </span>
          </div>
          <p role={fresh ? "status" : undefined} className="font-display text-base font-medium text-ochre">
            {headline}
          </p>
          <MoneyAmount
            minor={hero.netMinor}
            currency={hero.currency}
            signed
            className="block font-display text-[2.75rem] font-bold leading-none tracking-tight text-primary-foreground [overflow-wrap:anywhere] whitespace-normal"
          />
          {others.length ? (
            <p className="text-sm text-[#c9b8a6]">
              {others.map((m) => (
                <MoneyAmount key={m.currency} minor={m.netMinor} currency={m.currency} signed className="me-3 text-[#c9b8a6]" />
              ))}
            </p>
          ) : null}
          {/* Just completed: the headline is the confirmation, so name the transaction here. */}
          {fresh ? <p className="text-sm text-[#c9b8a6]">{description}</p> : null}
        </section>

        <div className="rounded-[1.5rem] bg-surface px-5 py-1 ring-1 ring-border">
          <dl className="flex flex-col" data-testid="receipt">
            <Row label={t("detail.type")}>{t(`types.${tx.type}`)}</Row>
            <Row label={t("detail.amount")}>
              <MoneyAmount minor={tx.primaryAmountMinor} currency={tx.primaryCurrency} />
            </Row>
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
                  {p.rate ? (
                    <bdi className="tabular">
                      {tc("exchange.rateFriendly", { amount: formatMoney(quoteUnitInBaseMinor(p.rate, p.from as "NGN"), p.from as "NGN", locale) })}
                    </bdi>
                  ) : null}
                  <bdi dir="ltr" className="tabular text-xs font-normal text-muted-foreground">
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
              {format.dateTime(new Date(tx.createdAt), { dateStyle: "medium", timeStyle: "short" })}
            </Row>
            <Row label={t("detail.status")}>
              <StatusBadge status={tx.status} />
            </Row>
            <Row label={t("detail.reference")}>
              <bdi dir="ltr" className="font-mono text-sm" data-testid="reference">
                {tx.reference}
              </bdi>
              <CopyButton value={tx.reference} label={t("detail.copy")} copiedLabel={t("detail.copied")} />
            </Row>
          </dl>
        </div>
        <p className="px-1 text-xs text-muted-foreground">{t("detail.demoNote")}</p>

        <div className="grid grid-cols-2 gap-2.5">
          <ShareButton text={shareText} label={t("detail.share")} copiedLabel={t("detail.copied")} className={outlined} />
          <Link
            href={`/support/new?category=transaction_issue&transaction=${tx.id}`}
            className={`flex items-center justify-center gap-2 px-2 text-center ${outlined}`}
            data-testid="report-problem"
          >
            <LifeBuoy aria-hidden className="size-5 shrink-0" />
            {t("detail.problem")}
          </Link>
        </div>
        <Link href="/home" className="flex h-14 items-center justify-center rounded-full bg-primary font-display text-base font-semibold text-ochre hover:bg-cocoa-deep">
          {t("detail.done")}
        </Link>
      </div>
    </AppShell>
  );
}
