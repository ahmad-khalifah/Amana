import { Suspense, use } from "react";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ReceiptText } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { CURRENCY_CODES } from "@/lib/money/currencies";
import { cn } from "@/lib/utils";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { listTransactions } from "@/features/wallet/queries";
import { historyHref, parseHistoryParams, type HistoryParams } from "@/features/wallet/filters";
import { TRANSACTION_TYPES } from "@/features/wallet/types";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { TransactionRow } from "@/components/wallet/TransactionRow";
import { Card } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";

const PAGE_SIZE = 20;

/** Transaction history (spec 4.8) with currency and type filters and keyset pagination. */
export default function TransactionsPage({ params, searchParams }: PageProps<"/[locale]/transactions">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <AppShell active="transactions">
      <Suspense fallback={<Skeleton className="mx-5 mt-6 h-96" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium",
        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface hover:bg-surface-muted",
      )}
    >
      {children}
    </Link>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/[locale]/transactions">["searchParams"] }) {
  await requireCompletedViewer();
  const filters = parseHistoryParams(await searchParams);
  const [rows, t, tn, th] = await Promise.all([
    listTransactions({ ...filters, limit: PAGE_SIZE + 1 }),
    getTranslations("transactions"),
    getTranslations("ui.nav"),
    getTranslations("ui.states"),
  ]);
  const page = rows.slice(0, PAGE_SIZE);
  const last = page.at(-1);
  const next: HistoryParams | null =
    rows.length > PAGE_SIZE && last ? { ...filters, before: { createdAt: last.createdAt, id: last.id } } : null;
  const base = { currency: filters.currency, type: filters.type };
  const filtered = Boolean(filters.currency || filters.type);

  return (
    <>
      <PageHeader title={tn("transactions")} />
      <div className="flex flex-col gap-4 px-5 pb-10 md:px-8">
        <nav aria-label={t("filters.currency")} className="-mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
          <Chip href={historyHref({ type: filters.type })} active={!filters.currency}>
            {t("filters.allCurrencies")}
          </Chip>
          {CURRENCY_CODES.map((c) => (
            <Chip key={c} href={historyHref({ ...base, currency: c })} active={filters.currency === c}>
              {c}
            </Chip>
          ))}
        </nav>
        <nav aria-label={t("filters.type")} className="-mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
          <Chip href={historyHref({ currency: filters.currency })} active={!filters.type}>
            {t("filters.allTypes")}
          </Chip>
          {TRANSACTION_TYPES.slice(0, 4).map((type) => (
            <Chip key={type} href={historyHref({ ...base, type })} active={filters.type === type}>
              {t(`types.${type}`)}
            </Chip>
          ))}
        </nav>

        <Card className="py-1">
          {page.length ? (
            <ul className="divide-y divide-border" data-testid="history">
              {page.map((tx) => (
                <TransactionRow key={tx.id} tx={tx} currency={filters.currency} />
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<ReceiptText />}
              title={filtered ? t("filters.noneTitle") : th("emptyTitle")}
              body={filtered ? t("filters.noneBody") : th("emptyBody")}
            />
          )}
        </Card>

        <div className="flex justify-between gap-4">
          {filters.before ? (
            <Link href={historyHref(base)} className="inline-flex min-h-11 items-center text-sm font-semibold text-interactive underline">
              {t("pagination.newest")}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={historyHref(next)} className="inline-flex min-h-11 items-center text-sm font-semibold text-interactive underline">
              {t("pagination.older")}
            </Link>
          ) : null}
        </div>
      </div>
    </>
  );
}
