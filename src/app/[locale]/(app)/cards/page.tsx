import { Suspense, use } from "react";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ChevronRight, Truck } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { listCards } from "@/features/cards/queries";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { CardFace } from "@/components/cards/CardFace";
import { CardStatusBadge } from "@/components/cards/CardStatusBadge";
import { RequestVirtualCardForm } from "@/components/cards/CardForms";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";

/** Card overview (spec 4.7): the customer's demo cards and how to get the ones they don't have. */
export default function CardsPage({ params }: PageProps<"/[locale]/cards">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <AppShell active="cards">
      <Suspense fallback={<Skeleton className="mx-5 mt-6 h-64" />}>
        <Content />
      </Suspense>
    </AppShell>
  );
}

async function Content() {
  await requireCompletedViewer();
  const [cards, t] = await Promise.all([listCards(), getTranslations("cards")]);
  const has = (type: "virtual" | "physical") => cards.some((c) => c.type === type);

  return (
    <>
      <PageHeader title={t("title")} />
      <div className="flex flex-col gap-6 px-5 pb-10 md:px-8">
        <p className="text-sm text-muted-foreground">{t("notPayment")}</p>

        {cards.length ? (
          <ul className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {cards.map((card) => (
              <li key={card.id}>
                <Link href={`/cards/${card.id}`} className="flex flex-col gap-3 rounded-2xl p-1 hover:bg-surface-muted/60">
                  <CardFace card={card} />
                  <span className="flex items-center justify-between gap-3 px-1">
                    <span className="flex items-center gap-2">
                      <span className="font-semibold">{t(`types.${card.type}`)}</span>
                      <CardStatusBadge status={card.status} />
                    </span>
                    <ChevronRight aria-hidden className="size-5 text-muted-foreground rtl:-scale-x-100" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Card className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">{t("emptyTitle")}</h2>
            <p className="text-base text-muted-foreground">{t("emptyBody")}</p>
          </Card>
        )}

        {!has("virtual") || !has("physical") ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {!has("virtual") ? (
              <Card className="flex flex-col gap-3">
                <h2 className="text-lg font-semibold">{t("types.virtual")}</h2>
                <p className="text-base text-muted-foreground">{t("typeHint.virtual")}</p>
                <RequestVirtualCardForm />
              </Card>
            ) : null}
            {!has("physical") ? (
              <Card className="flex flex-col gap-3">
                <h2 className="text-lg font-semibold">{t("types.physical")}</h2>
                <p className="text-base text-muted-foreground">{t("typeHint.physical")}</p>
                <Button asChild variant="secondary" block>
                  <Link href="/cards/new">
                    <Truck aria-hidden />
                    {t("orderPhysical")}
                  </Link>
                </Button>
              </Card>
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  );
}
