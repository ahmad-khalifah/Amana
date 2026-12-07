import { Suspense, use } from "react";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeftRight, CreditCard, Plus, ReceiptText } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getDemoRate, getWallets, listTransactions } from "@/features/wallet/queries";
import { getUnreadCount } from "@/features/notifications/queries";
import { listCards } from "@/features/cards/queries";
import { getPreferences } from "@/features/settings/queries";
import { CardFace } from "@/components/cards/CardFace";
import { CardStatusBadge } from "@/components/cards/CardStatusBadge";
import { estimateInBase } from "@/lib/money/convert";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { MoneyAmount } from "@/components/brand/MoneyAmount";
import { WalletCard } from "@/components/wallet/WalletCard";
import { TransactionRow } from "@/components/wallet/TransactionRow";
import { NotificationBell } from "@/components/wallet/NotificationBell";
import { Card } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";

/** Dashboard (spec 4.4): greeting, total, wallets, quick actions, card overview, recent activity, notifications. */
export default function Home({ params }: PageProps<"/[locale]/home">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <AppShell active="home">
      <Suspense fallback={<HomeSkeleton />}>
        <Dashboard />
      </Suspense>
    </AppShell>
  );
}

async function Dashboard() {
  const viewer = await requireCompletedViewer();
  const [wallets, recent, unread, rate, cards, prefs] = await Promise.all([
    getWallets(),
    listTransactions({ limit: 5 }),
    getUnreadCount(),
    getDemoRate("NGN", "SAR"),
    listCards(),
    getPreferences(),
  ]);
  const tc = await getTranslations("cards");
  const t = await getTranslations("ui.home");
  const tn = await getTranslations("ui.nav");
  const ta = await getTranslations("ui.actions");
  const ts = await getTranslations("ui.states");
  const tw = await getTranslations("wallet");
  const firstName = (viewer.fullName ?? "").split(" ")[0] || viewer.email;

  const ngn = wallets.find((w) => w.currency === "NGN")?.balanceMinor ?? 0n;
  const sar = wallets.find((w) => w.currency === "SAR")?.balanceMinor ?? 0n;
  const total = rate ? ngn + estimateInBase(sar, "NGN", "SAR", rate) : ngn;

  const actions = [
    { href: "/wallet/NGN/add", label: ta("addMoney"), Icon: Plus },
    { href: "/exchange", label: ta("exchange"), Icon: ArrowLeftRight },
    { href: "/cards", label: tn("cards"), Icon: CreditCard },
    { href: "/transactions", label: tn("transactions"), Icon: ReceiptText },
  ];

  return (
    <>
      <PageHeader title={t("greeting", { name: firstName })} action={<NotificationBell unread={unread} />} />
      <div className="flex flex-col gap-8 px-5 pb-10 md:px-8">
        <section aria-labelledby="total-heading" className="flex flex-col gap-1">
          <h2 id="total-heading" className="text-sm font-medium text-muted-foreground">
            {tw("total")}
          </h2>
          <p className="text-4xl font-semibold" data-testid="total-balance">
            <MoneyAmount minor={total} currency="NGN" masked={prefs.hideBalances} />
          </p>
          <p className="text-sm text-muted-foreground">{rate ? tw("totalNote") : tw("totalNoRate")}</p>
        </section>

        <section aria-label={tw("title")} className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {wallets.map((w) => (
            <WalletCard key={w.walletId} wallet={w} masked={prefs.hideBalances} />
          ))}
        </section>

        <section aria-labelledby="actions-heading" className="flex flex-col gap-3">
          <h2 id="actions-heading" className="text-lg font-semibold">
            {t("quickActions")}
          </h2>
          <ul className="grid grid-cols-4 gap-2 md:max-w-xl">
            {actions.map(({ href, label, Icon }) => (
              <li key={href}>
                <Link href={href} className="flex flex-col items-center gap-2 rounded-[var(--radius-control)] py-2 text-center text-sm font-medium hover:bg-surface-muted">
                  <span className="flex size-14 items-center justify-center rounded-[1.1rem] bg-surface text-primary shadow-sm">
                    <Icon aria-hidden className="size-6" />
                  </span>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section aria-labelledby="recent-heading" className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 id="recent-heading" className="text-lg font-semibold">
                {t("recent")}
              </h2>
              <Link href="/transactions" className="inline-flex min-h-11 items-center text-sm font-semibold text-interactive underline">
                {t("seeAll")}
              </Link>
            </div>
            <Card className="py-1">
              {recent.length ? (
                <ul className="divide-y divide-border">
                  {recent.map((tx) => (
                    <TransactionRow key={tx.id} tx={tx} />
                  ))}
                </ul>
              ) : (
                <EmptyState icon={<ReceiptText />} title={ts("emptyTitle")} body={ts("emptyBody")} />
              )}
            </Card>
          </section>
          <section aria-labelledby="card-heading" className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 id="card-heading" className="text-lg font-semibold">
                {t("cardTitle")}
              </h2>
              {cards.length ? (
                <Link href="/cards" className="inline-flex min-h-11 items-center text-sm font-semibold text-interactive underline">
                  {tc("overview.manage")}
                </Link>
              ) : null}
            </div>
            {cards.length ? (
              <Link href={`/cards/${cards[0].id}`} className="flex flex-col gap-2" data-testid="card-overview">
                <CardFace card={cards[0]} />
                <CardStatusBadge status={cards[0].status} />
              </Link>
            ) : (
              <Card className="flex flex-col items-start gap-3">
                <CreditCard aria-hidden className="size-8 text-muted-foreground" />
                <p className="text-base text-muted-foreground">{tc("emptyBody")}</p>
                <Link href="/cards" className="inline-flex min-h-11 items-center font-semibold text-interactive underline">
                  {tc("overview.get")}
                </Link>
              </Card>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function HomeSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6 px-5 pt-6 md:px-8">
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-12 w-2/3" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}
