import { Suspense, use } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { ComingSoon } from "@/components/layout/ComingSoon";

/** Placeholder until Phase 4-6 build this screen. */
export default function WalletPage({ params }: PageProps<"/[locale]/wallet">) {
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
  const t = await getTranslations("ui.nav");
  return (
    <>
      <PageHeader title={t("wallet")} />
      <ComingSoon />
    </>
  );
}
