import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { Skeleton } from "@/components/ui/feedback";
import { AddMoneyForm } from "./AddMoneyForm";

/** Demo deposit into the naira wallet. Riyal arrives only through exchange. The URL segment is only known at request time, so the whole page (shell included) streams. */
export default function Page({ params }: PageProps<"/[locale]/wallet/[currency]/add">) {
  return (
    <Suspense fallback={<Skeleton className="m-5 h-64" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[locale]/wallet/[currency]/add">["params"] }) {
  setRequestLocale((await params).locale as AppLocale);
  const { currency } = await params;
  if (currency !== "NGN") notFound();
  await requireCompletedViewer();
  const t = await getTranslations("wallet.add");
  // A fresh key per rendered form: a double tap or retry posts once.
  const idempotencyKey = `dep-${randomUUID()}`;
  return (
    <AppShell active="wallet">
      <PageHeader title={t("title")} />
      <div className="flex max-w-md flex-col gap-4 px-5 pb-10 md:px-8">
        <p className="text-base text-muted-foreground">{t("body")}</p>
        <AddMoneyForm idempotencyKey={idempotencyKey} />
      </div>
    </AppShell>
  );
}
