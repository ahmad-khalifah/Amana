import { Suspense, use } from "react";
import Link from "next/link";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { ChevronRight, CircleHelp, ReceiptText, UserRound } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { listMyTickets } from "@/features/support/queries";
import { FAQ_KEYS } from "@/features/support/categories";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { SettingsList } from "@/components/settings/SettingsList";
import { TicketStatusBadge } from "@/components/support/TicketStatusBadge";
import { Card } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";

/** Support centre (spec 4.10): common questions, ways to contact us, and past conversations. */
export default function Support({ params }: PageProps<"/[locale]/support">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <AppShell active="profile">
      <Suspense fallback={<Skeleton className="mx-5 mt-6 h-96" />}>
        <Content />
      </Suspense>
    </AppShell>
  );
}

async function Content() {
  await requireCompletedViewer();
  const [t, tt, format, tickets] = await Promise.all([
    getTranslations("support"),
    getTranslations("settings"),
    getFormatter(),
    listMyTickets(),
  ]);
  const topics = [
    { href: "/support/new?category=transaction_issue", label: t("topics.transaction_issue.label"), hint: t("topics.transaction_issue.hint"), Icon: ReceiptText },
    { href: "/support/new?category=account", label: t("topics.account.label"), hint: t("topics.account.hint"), Icon: UserRound },
    { href: "/support/new?category=general", label: t("topics.general.label"), hint: t("topics.general.hint"), Icon: CircleHelp },
  ];

  return (
    <>
      <PageHeader title={t("title")} back={{ href: "/profile", label: tt("title") }} />
      <div className="flex max-w-2xl flex-col gap-8 px-5 pb-10 md:px-8">
        <section aria-labelledby="faq-heading" className="flex flex-col gap-3">
          <h2 id="faq-heading" className="text-lg font-semibold">
            {t("faqTitle")}
          </h2>
          <Card className="py-1">
            <div className="divide-y divide-border" data-testid="faq">
              {FAQ_KEYS.map((k) => (
                <details key={k} className="group py-1">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2 text-base font-medium">
                    {t(`faq.${k}.q`)}
                    <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 rtl:-scale-x-100 rtl:group-open:rotate-90" />
                  </summary>
                  <p className="pb-3 text-base text-muted-foreground">{t(`faq.${k}.a`)}</p>
                </details>
              ))}
            </div>
          </Card>
        </section>

        <section aria-labelledby="contact-heading" className="flex flex-col gap-3">
          <h2 id="contact-heading" className="text-lg font-semibold">
            {t("contactTitle")}
          </h2>
          <p className="text-base text-muted-foreground">{t("contactNote")}</p>
          <SettingsList items={topics} label={t("contactTitle")} />
        </section>

        <section aria-labelledby="tickets-heading" className="flex flex-col gap-3">
          <h2 id="tickets-heading" className="text-lg font-semibold">
            {t("myTickets")}
          </h2>
          <Card className="py-1">
            {tickets.length ? (
              <ul className="divide-y divide-border" data-testid="my-tickets">
                {tickets.map((ticket) => (
                  <li key={ticket.id}>
                    <Link href={`/support/${ticket.id}`} className="flex items-center gap-3 py-3 hover:bg-surface-muted/60">
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="truncate text-base font-medium">{ticket.subject}</span>
                        <span className="text-sm text-muted-foreground">
                          {t(`categories.${ticket.category}`)} · {format.relativeTime(new Date(ticket.updatedAt), new Date())}
                        </span>
                      </span>
                      <TicketStatusBadge status={ticket.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title={t("noTickets")} body={t("noTicketsBody")} />
            )}
          </Card>
        </section>
      </div>
    </>
  );
}
