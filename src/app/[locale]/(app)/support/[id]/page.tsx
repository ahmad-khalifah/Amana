import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getMyTicket } from "@/features/support/queries";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { ReplyForm } from "@/components/support/SupportForms";
import { TicketStatusBadge } from "@/components/support/TicketStatusBadge";
import { FormMessage } from "@/components/forms/FormParts";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";
import { cn } from "@/lib/utils";

/** One support conversation. Staff appear as "JAKAH support", never by name. */
export default function Ticket({ params, searchParams }: PageProps<"/[locale]/support/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="m-5 h-96" />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/support/[id]">["params"];
  searchParams: PageProps<"/[locale]/support/[id]">["searchParams"];
}) {
  const { locale, id } = await params;
  setRequestLocale(locale as AppLocale);
  const query = await searchParams;
  await requireCompletedViewer();
  const ticket = await getMyTicket(id);
  if (!ticket) notFound();
  const [t, format] = await Promise.all([getTranslations("support"), getFormatter()]);
  const date = (v: string) => format.dateTime(new Date(v), { dateStyle: "medium", timeStyle: "short" });

  return (
    <AppShell active="profile">
      <PageHeader title={ticket.subject} back={{ href: "/support", label: t("title") }} />
      <div className="flex max-w-2xl flex-col gap-4 px-5 pb-10 md:px-8">
        {query.new === "1" ? <FormMessage tone="info">{t("ticket.created")}</FormMessage> : null}
        {query.sent === "1" ? <FormMessage tone="info">{t("ticket.sent")}</FormMessage> : null}
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <TicketStatusBadge status={ticket.status} />
          <span>{t(`categories.${ticket.category}`)}</span>
          {ticket.relatedTransactionId ? (
            <Link href={`/transactions/${ticket.relatedTransactionId}`} className="font-semibold text-interactive underline">
              {t("ticket.openTransaction")}
            </Link>
          ) : null}
        </div>

        <ol className="flex flex-col gap-3" data-testid="conversation">
          <Message who={t("ticket.you")} when={date(ticket.createdAt)} body={ticket.description} />
          {ticket.messages.map((m) => (
            <Message key={m.id} who={m.fromSupport ? t("ticket.support") : t("ticket.you")} when={date(m.createdAt)} body={m.body} support={m.fromSupport} />
          ))}
        </ol>

        {ticket.status === "closed" ? (
          <p className="text-sm text-muted-foreground">{t("ticket.closedNote")}</p>
        ) : (
          <Card>
            <ReplyForm ticketId={ticket.id} />
          </Card>
        )}
      </div>
    </AppShell>
  );
}

function Message({ who, when, body, support = false }: { who: string; when: string; body: string; support?: boolean }) {
  return (
    <li className={cn("rounded-[var(--radius-card)] border p-4", support ? "border-primary/30 bg-surface-muted" : "border-border bg-surface")}>
      <p className="mb-1 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{who}</span> · {when}
      </p>
      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{body}</p>
    </li>
  );
}
