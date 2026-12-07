import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ReceiptText } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getCard, listCardTransactions } from "@/features/cards/queries";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { CardFace } from "@/components/cards/CardFace";
import { CardStatusBadge } from "@/components/cards/CardStatusBadge";
import { DeliveryTimeline } from "@/components/cards/DeliveryTimeline";
import { CardChangeButton, DemoPaymentForm } from "@/components/cards/CardForms";
import { TransactionRow } from "@/components/wallet/TransactionRow";
import { FormMessage } from "@/components/forms/FormParts";
import { Card } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";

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
  await requireCompletedViewer();
  const card = await getCard(cardId);
  if (!card) notFound();
  const [history, t, tc] = await Promise.all([
    listCardTransactions(card.id),
    getTranslations("cards"),
    getTranslations("cards.physical.countries"),
  ]);
  // A fresh key per rendered payment form: a double tap or retry posts once (ADR-0007).
  const idempotencyKey = `card-${randomUUID()}`;
  const deliveryPending = card.type === "physical" && ["requested", "in_production", "dispatched"].includes(card.status);

  return (
    <AppShell active="cards">
      <PageHeader title={t(`types.${card.type}`)} />
      <div className="flex max-w-2xl flex-col gap-6 px-5 pb-10 md:px-8">
        {isNew === "1" ? <FormMessage tone="info">{t(card.type === "virtual" ? "done.virtual" : "done.physical")}</FormMessage> : null}

        <div className="flex flex-col gap-3">
          <CardFace card={card} />
          <div className="flex flex-wrap items-center gap-2">
            <CardStatusBadge status={card.status} />
            <span className="text-sm text-muted-foreground">{t("spendsFrom")}</span>
          </div>
          <p className="text-sm text-muted-foreground">{t("notPayment")}</p>
        </div>

        {card.status === "frozen" ? <FormMessage tone="info">{t("frozenNote")}</FormMessage> : null}
        {card.status === "active" ? <CardChangeButton cardId={card.id} change="freeze" /> : null}
        {card.status === "frozen" ? <CardChangeButton cardId={card.id} change="unfreeze" variant="accent" /> : null}

        {card.type === "physical" ? (
          <Card className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold">{t("delivery.title")}</h2>
            {card.delivery ? (
              <p className="text-base">{t("delivery.address", { city: card.delivery.city, country: tc(card.delivery.country as "NG" | "SA") })}</p>
            ) : null}
            <DeliveryTimeline status={card.status} events={card.events} />
            {deliveryPending ? <CardChangeButton cardId={card.id} change="advance" /> : null}
            {card.status === "delivered" ? <CardChangeButton cardId={card.id} change="activate" variant="accent" /> : null}
            <p className="text-sm text-muted-foreground">{t("delivery.demoNote")}</p>
          </Card>
        ) : null}

        {card.status === "active" ? (
          <Card className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold">{t("pay.title")}</h2>
            <p className="text-sm text-muted-foreground">{t("pay.note")}</p>
            <DemoPaymentForm cardId={card.id} idempotencyKey={idempotencyKey} />
          </Card>
        ) : null}

        <section aria-labelledby="card-history" className="flex flex-col gap-2">
          <h2 id="card-history" className="text-lg font-semibold">
            {t("history")}
          </h2>
          <Card className="py-1">
            {history.length ? (
              <ul className="divide-y divide-border" data-testid="card-history">
                {history.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} />
                ))}
              </ul>
            ) : (
              <EmptyState icon={<ReceiptText />} title={t("historyEmpty")} body={t("notPayment")} />
            )}
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
