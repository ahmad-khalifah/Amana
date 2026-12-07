import { Suspense } from "react";
import { getFormatter, getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { listTransactions } from "@/features/wallet/queries";
import { TICKET_CATEGORIES, type TicketCategory } from "@/features/support/categories";
import { formatMoney } from "@/lib/money/money";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { TicketForm } from "@/components/support/SupportForms";
import { describeTransaction, type Translate } from "@/components/wallet/TransactionRow";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";

/** Contact support: report a transaction issue, account help or a general enquiry (spec 4.10). */
export default function NewTicket({ params, searchParams }: PageProps<"/[locale]/support/new">) {
  // The query string is only known at request time, so the whole page streams (as for [id] pages).
  return (
    <Suspense fallback={<Skeleton className="mx-5 mt-6 h-96" />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const TOPICS = ["close", "email"] as const;

async function Content({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/support/new">["params"];
  searchParams: PageProps<"/[locale]/support/new">["searchParams"];
}) {
  setRequestLocale((await params).locale as AppLocale);
  const query = await searchParams;
  await requireCompletedViewer();
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const asked = first(query.category);
  const category: TicketCategory = (TICKET_CATEGORIES as readonly string[]).includes(asked ?? "") ? (asked as TicketCategory) : "general";
  const topic = TOPICS.find((x) => x === first(query.topic));
  const tx = first(query.transaction);
  const transactionId = tx && /^[0-9a-f-]{36}$/i.test(tx) ? tx : undefined;

  const [t, tAll, format, locale, recent] = await Promise.all([
    getTranslations("support"),
    getTranslations(),
    getFormatter(),
    getLocale() as Promise<AppLocale>,
    listTransactions({ limit: 20 }),
  ]);
  const options = recent.map((r) => ({
    id: r.id,
    label: `${format.dateTime(new Date(r.createdAt), { dateStyle: "medium" })} · ${describeTransaction(tAll as unknown as Translate, r)} · ${formatMoney(r.primaryAmountMinor, r.primaryCurrency, locale)}`,
  }));

  return (
    <AppShell active="profile">
      <PageHeader title={t("new.title")} back={{ href: "/support", label: t("title") }} />
      <div className="flex max-w-xl flex-col gap-4 px-5 pb-10 md:px-8">
        <p className="text-base text-muted-foreground">{t("contactNote")}</p>
        <Card>
          <TicketForm
            category={topic ? "account" : category}
            transactionId={transactionId}
            transactions={options}
            subject={topic ? t(`new.subjects.${topic}`) : undefined}
          />
        </Card>
      </div>
    </AppShell>
  );
}
