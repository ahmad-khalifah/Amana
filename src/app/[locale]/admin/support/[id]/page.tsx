import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireStaffPage } from "@/features/admin/guard";
import { emailsFor, getTicket, TICKET_STATUSES } from "@/features/admin/queries";
import { replyToTicket, updateTicket } from "@/features/admin/actions";
import { AdminShell, AdminSkeleton } from "@/components/admin/AdminShell";
import { ActionForm } from "@/components/admin/ActionForm";
import { SubmitButton } from "@/components/forms/FormParts";
import { Label } from "@/components/ui/field";
import { cn } from "@/lib/utils";

/** One support enquiry: the conversation, a reply box, status and assignment. */
export default function AdminTicket({ params }: PageProps<"/[locale]/admin/support/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[locale]/admin/support/[id]">["params"] }) {
  const { locale, id } = await params;
  setRequestLocale(locale as AppLocale);
  const staff = await requireStaffPage();
  const found = await getTicket(id);
  if (!found) notFound();
  const { ticket, messages } = found;
  const [t, format] = await Promise.all([getTranslations("admin"), getFormatter()]);
  const names = await emailsFor([ticket.assigned_to, ...messages.map((m) => m.author_id)]);
  const customer = ticket.profiles as { email?: string; full_name?: string } | null;
  const date = (v: string) => format.dateTime(new Date(v), { dateStyle: "medium", timeStyle: "short" });

  return (
    <AdminShell active="support" roles={staff.roles} title={ticket.subject}>
      <div className="grid grid-cols-1 max-w-5xl gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-4">
          <article className="rounded-[var(--radius-card)] border border-border bg-surface p-4">
            <p className="mb-2 text-sm text-muted-foreground">
              <bdi dir="ltr">{customer?.email}</bdi> · {date(ticket.created_at)}
            </p>
            <p className="whitespace-pre-wrap">{ticket.description}</p>
          </article>
          <ol className="flex flex-col gap-3" data-testid="ticket-messages">
            {messages.map((m) => (
              <li key={m.id} className={cn("rounded-[var(--radius-card)] border p-4", m.is_staff ? "border-primary/30 bg-surface-muted" : "border-border bg-surface")}>
                <p className="mb-1 text-sm text-muted-foreground">
                  {m.is_staff ? t("support.staffReply") : t("support.customerMessage")} · <bdi dir="ltr">{names[m.author_id] ?? ""}</bdi> · {date(m.created_at)}
                </p>
                <p className="whitespace-pre-wrap">{m.body}</p>
              </li>
            ))}
          </ol>
          <ActionForm action={replyToTicket}>
            <input type="hidden" name="ticketId" value={ticket.id} />
            <Label htmlFor="body">{t("support.reply")}</Label>
            <textarea id="body" name="body" rows={4} maxLength={5000} required className="rounded-[var(--radius-control)] border border-border bg-surface p-3" />
            <p className="text-sm text-muted-foreground">{t("support.replyNote")}</p>
            <SubmitButton variant="primary">{t("support.send")}</SubmitButton>
          </ActionForm>
        </section>

        <aside className="flex flex-col gap-4">
          <dl className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-border bg-surface p-4 text-sm">
            <dt className="text-muted-foreground">{t("support.status")}</dt>
            <dd className="font-semibold" data-testid="ticket-status">{t(`ticketStatus.${ticket.status}`)}</dd>
            <dt className="text-muted-foreground">{t("support.category")}</dt>
            <dd>{t(`ticketCategory.${ticket.category}`)}</dd>
            <dt className="text-muted-foreground">{t("support.assignee")}</dt>
            <dd>{ticket.assigned_to ? <bdi dir="ltr">{names[ticket.assigned_to]}</bdi> : t("support.unassigned")}</dd>
            <dt className="text-muted-foreground">{t("transactions.customer")}</dt>
            <dd>
              <Link href={`/admin/customers/${ticket.user_id}`} className="text-interactive underline">
                {customer?.full_name || customer?.email}
              </Link>
            </dd>
            {ticket.related_transaction_id ? (
              <>
                <dt className="text-muted-foreground">{t("support.transaction")}</dt>
                <dd>
                  <Link href={`/admin/transactions/${ticket.related_transaction_id}`} className="text-interactive underline">
                    {t("transactions.open")}
                  </Link>
                </dd>
              </>
            ) : null}
          </dl>
          <ActionForm action={updateTicket} className="rounded-[var(--radius-card)] border border-border bg-surface p-4">
            <input type="hidden" name="ticketId" value={ticket.id} />
            <Label htmlFor="status">{t("support.changeStatus")}</Label>
            <select id="status" name="status" defaultValue={ticket.status} className="h-12 rounded-[var(--radius-control)] border border-border bg-surface px-3">
              {TICKET_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(`ticketStatus.${s}`)}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" name="assign" value="me" className="size-5" />
              {t("support.assignMe")}
            </label>
            <SubmitButton variant="secondary">{t("support.save")}</SubmitButton>
          </ActionForm>
        </aside>
      </div>
    </AdminShell>
  );
}
