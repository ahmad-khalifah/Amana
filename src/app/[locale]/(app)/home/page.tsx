import { Suspense, use } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { MoneyAmount } from "@/components/brand/MoneyAmount";
import { LogoSymbol } from "@/components/brand/Logo";
import { Skeleton } from "@/components/ui/feedback";
import type { CurrencyCode } from "@/lib/money/currencies";

/** Phase 3 home: greeting and wallet balances. The full dashboard arrives in Phase 4. */
export default function Home({ params }: PageProps<"/[locale]/home">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <AppShell active="home">
      <Suspense fallback={<HomeSkeleton />}>
        <Content />
      </Suspense>
    </AppShell>
  );
}

async function Content() {
  const viewer = await requireCompletedViewer();
  const t = await getTranslations("ui.home");
  const supabase = await createSupabaseServerClient();
  const { data: wallets } = await supabase.rpc("get_my_wallets");
  const firstName = (viewer.fullName ?? "").split(" ")[0] || viewer.email;

  return (
    <>
      <PageHeader title={t("greeting", { name: firstName })} />
      <section className="flex flex-col gap-4 px-5 md:px-8" aria-labelledby="wallets-heading">
        <h2 id="wallets-heading" className="text-lg font-semibold">
          {t("wallets")}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {(wallets ?? []).map((w: { wallet_id: string; currency: string; balance_minor: number | string }) => (
            <div
              key={w.wallet_id}
              data-testid={`wallet-${w.currency}`}
              className="relative overflow-hidden rounded-[var(--radius-card)] bg-primary p-5 text-primary-foreground"
            >
              <LogoSymbol tone="reversed" className="absolute -bottom-10 -end-6 h-36 opacity-10" />
              <p className="text-sm text-[#a9bdb3]">{w.currency === "NGN" ? t("ngnWallet") : t("sarWallet")}</p>
              <p className="mt-1 text-3xl font-semibold">
                <MoneyAmount minor={String(w.balance_minor)} currency={w.currency as CurrencyCode} />
              </p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function HomeSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4 px-5 pt-6 md:px-8">
      <Skeleton className="h-8 w-1/2" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    </div>
  );
}
