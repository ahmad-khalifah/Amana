import { Suspense, use } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getWallets } from "@/features/wallet/queries";
import { getPreferences } from "@/features/settings/queries";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { WalletCard } from "@/components/wallet/WalletCard";
import { Skeleton } from "@/components/ui/feedback";

export default function Wallets({ params }: PageProps<"/[locale]/wallet">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <AppShell active="wallet">
      <Suspense fallback={<Skeleton className="mx-5 mt-6 h-40" />}>
        <Content />
      </Suspense>
    </AppShell>
  );
}

async function Content() {
  await requireCompletedViewer();
  const [wallets, t, prefs] = await Promise.all([getWallets(), getTranslations("wallet"), getPreferences()]);
  return (
    <>
      <PageHeader title={t("title")} />
      <div className="flex flex-col gap-4 px-5 pb-10 md:px-8">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {wallets.map((w) => (
            <WalletCard key={w.walletId} wallet={w} masked={prefs.hideBalances} />
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{t("disclosure")}</p>
      </div>
    </>
  );
}
