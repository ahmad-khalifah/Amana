import { Suspense, use } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { PhysicalCardForm } from "@/components/cards/CardForms";
import { Skeleton } from "@/components/ui/feedback";

export default function NewPhysicalCard({ params }: PageProps<"/[locale]/cards/new">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <AppShell active="cards">
      <Suspense fallback={<Skeleton className="mx-5 mt-6 h-96" />}>
        <Content />
      </Suspense>
    </AppShell>
  );
}

async function Content() {
  await requireCompletedViewer();
  const t = await getTranslations("cards.physical");
  return (
    <>
      <PageHeader title={t("title")} />
      <div className="flex max-w-md flex-col gap-5 px-5 pb-10 md:px-8">
        <p className="text-base text-muted-foreground">{t("body")}</p>
        <PhysicalCardForm />
      </div>
    </>
  );
}
