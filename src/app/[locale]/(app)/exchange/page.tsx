import { Suspense, use } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { ComingSoon } from "@/components/layout/ComingSoon";

/** Placeholder: the exchange flow is Phase 5. */
export default function ExchangePage({ params }: PageProps<"/[locale]/exchange">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <AppShell active="wallet">
      <Suspense fallback={null}>
        <Content />
      </Suspense>
    </AppShell>
  );
}

async function Content() {
  await requireCompletedViewer();
  const t = await getTranslations("ui.actions");
  return (
    <>
      <PageHeader title={t("exchange")} />
      <ComingSoon />
    </>
  );
}
