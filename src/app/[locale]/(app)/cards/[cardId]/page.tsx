import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Link from "next/link";
import { ShoppingBag, Truck } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getCard, listCardTransactions, listCards } from "@/features/cards/queries";
import { getWallets } from "@/features/wallet/queries";
import { getPreferences } from "@/features/settings/queries";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { CardFace } from "@/components/cards/CardFace";
import { CardStatusBadge } from "@/components/cards/CardStatusBadge";
import { DeliveryTimeline } from "@/components/cards/DeliveryTimeline";
import { CardChangeButton, DemoPaymentForm } from "@/components/cards/CardForms";
import { TILE } from "@/components/cards/tile";
import { TransactionRow } from "@/components/wallet/TransactionRow";
import { FormMessage } from "@/components/forms/FormParts";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";

/** Card details (spec 4.7): status, controls, simulated delivery, demo payments and card history. The URL segment is only known at request time, so the whole page streams. */
export default function Page({ params, searchParams }: PageProps<"/[locale]/cards/[cardId]">) {
  return (
    <Suspense fallback={<Skeleton className="m-5 h-96" />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/cards/[cardId]">["params"];
  searchParams: PageProps<"/[locale]/cards/[cardId]">["searchParams"];
}) {
  const { locale, cardId } = await params;
  setRequestLocale(locale as AppLocale);
  const { new: isNew } = await searchParams;
  const viewer = await requireCompletedViewer();
  const card = await getCard(cardId);
  if (!card) notFound();
  const [history, t, tc, wallets, prefs, cards] = await Promise.all([
    listCardTransactions(card.id),
    getTranslations("cards"),
    getTranslations("cards.physical.countries"),
    getWallets(),
    getPreferences(),
    listCards(),
  ]);
  const riyal = wallets.find((w) => w.currency === "SAR")?.balanceMinor ?? 0n;
  const physical = cards.find((c) => c.type === "physical");
  // A fresh key per rendered payment form: a double tap or retry posts once (ADR-0007).
  const idempotencyKey = `card-${randomUUID()}`;
  const deliveryPending = card.type === "physical" && ["requested", "in_production", "dispatched"].includes(card.status);

  return (
    <AppShell active="cards">
      <PageHeader title={t(`types.${card.type}`)} back={{ href: "/cards", label: t("title") }} />
      <div className="flex max-w-md flex-col gap-5 px-5 pb-10 md:px-8">
        {isNew === "1" ? <FormMessage tone="info">{t(card.type === "virtual" ? "done.virtual" : "done.physical")}</FormMessage> : null}

        <div className="flex flex-col gap-3">
          <CardFace card={card} holder={viewer.fullName} spendableMinor={riyal} masked={prefs.hideBalances} />
          <div className="flex flex-wrap items-center gap-2">
            <CardStatusBadge status={card.status} />
            <span className="text-sm text-muted-foreground">{t("spendsFrom")}</span>
          </div>
        </div>

        {card.status === "frozen" ? <FormMessage tone="info">{t("frozenNote")}</FormMessage> : null}

        <nav aria-label={t("controls")} className="grid grid-cols-3 gap-2.5">
          {card.status === "active" ? <CardChangeButton cardId={card.id} change="freeze" tile /> : null}
          {card.status === "frozen" ? <CardChangeButton cardId={card.id} change="unfreeze" tile /> : null}
          {card.status === "active" ? (
            <a href="#pay" className={TILE}>
              <ShoppingBag aria-hidden />
              {t("tryPayment")}
            </a>
          ) : null}
          {card.type === "virtual" ? (
            <Link href={physical ? `/cards/${physical.id}` : "/cards/new"} className={TILE}>
              <Truck aria-hidden />
              {t("types.physical")}
            </Link>
          ) : null}
        </nav>

        {card.type === "physical" ? (
          <section aria-labelledby="delivery-title" className="flex flex-col gap-4 rounded-[1.375rem] bg-surface p-4 ring-1 ring-border">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="delivery-title" className="font-display text-base font-medium">
                {t("delivery.title")}
              </h2>
              <span className="text-xs font-semibold text-bronze">{t(`status.${card.status}`)}</span>
            </div>
            {card.delivery ? (
              <p className="text-sm">{t("delivery.address", { city: card.delivery.city, country: tc(card.delivery.country as "NG" | "SA") })}</p>
            ) : null}
            <DeliveryTimeline status={card.status} events={card.events} />
            {deliveryPending ? <CardChangeButton cardId={card.id} change="advance" /> : null}
            {card.status === "delivered" ? <CardChangeButton cardId={card.id} change="activate" variant="accent" /> : null}
            <p className="text-xs text-muted-foreground">{t("delivery.demoNote")}</p>
          </section>
        ) : null}

        {card.status === "active" ? (
          <section id="pay" aria-labelledby="pay-title" className="flex scroll-mt-6 flex-col gap-4 rounded-[1.375rem] bg-surface p-4 ring-1 ring-border">
            <h2 id="pay-title" className="font-display text-base font-medium">
              {t("pay.title")}
            </h2>
            <p className="text-sm text-muted-foreground">{t("pay.note")}</p>
            <DemoPaymentForm cardId={card.id} idempotencyKey={idempotencyKey} />
          </section>
        ) : null}

        <section aria-labelledby="card-history" className="flex flex-col gap-2">
          <h2 id="card-history" className="font-display text-base font-medium">
            {t("history")}
          </h2>
          {history.length ? (
            <Card className="py-1">
              <ul className="divide-y divide-border" data-testid="card-history">
                {history.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} />
                ))}
              </ul>
            </Card>
          ) : (
            <div className="flex flex-col items-center gap-1.5 rounded-[1.125rem] border border-dashed border-border px-5 py-5 text-center">
              <p className="text-sm font-medium">{t("historyEmpty")}</p>
              <p className="text-sm text-muted-foreground">{t("pay.note")}</p>
            </div>
          )}
        </section>

        <p className="text-center text-xs text-muted-foreground">{t("notPayment")}</p>
      </div>
    </AppShell>
  );
}
