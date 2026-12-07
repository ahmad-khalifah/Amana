"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Send } from "lucide-react";
import { Field, Input } from "@/components/ui/field";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { openTicket, replyToMyTicket, type SupportState } from "@/features/support/actions";
import { TICKET_CATEGORIES, type TicketCategory } from "@/features/support/categories";

const idle: SupportState = { status: "idle" };
const control = "rounded-[var(--radius-control)] border border-border bg-surface px-4 text-base aria-invalid:border-danger";

export interface TransactionOption {
  id: string;
  label: string;
}

export function TicketForm({
  category: initialCategory,
  transactionId,
  transactions,
  subject,
}: {
  category: TicketCategory;
  transactionId?: string;
  transactions: TransactionOption[];
  subject?: string;
}) {
  const t = useTranslations();
  const [state, action] = useActionState(openTicket, idle);
  const [category, setCategory] = useState<TicketCategory>(initialCategory);
  const err = (name: string) => (state.errors?.[name] ? t(state.errors[name]!) : undefined);
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      {state.message ? <FormMessage tone="error">{t(state.message)}</FormMessage> : null}
      <Field id="category" label={t("support.new.category")} error={err("category")}>
        {(p) => (
          <select {...p} name="category" value={category} onChange={(e) => setCategory(e.target.value as TicketCategory)} className={`h-12 ${control}`}>
            {TICKET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`support.categories.${c}`)}
              </option>
            ))}
          </select>
        )}
      </Field>
      {category === "transaction_issue" ? (
        <Field id="transactionId" label={t("support.new.transaction")} hint={t("support.new.transactionHint")} error={err("transactionId")}>
          {(p) => (
            <select {...p} name="transactionId" defaultValue={transactionId ?? ""} className={`h-12 ${control}`}>
              <option value="">{t("support.new.noTransaction")}</option>
              {transactions.map((tx) => (
                <option key={tx.id} value={tx.id}>
                  {tx.label}
                </option>
              ))}
            </select>
          )}
        </Field>
      ) : null}
      <Field id="subject" label={t("support.new.subject")} error={err("subject")}>
        {(p) => <Input {...p} name="subject" defaultValue={subject} required minLength={3} maxLength={200} />}
      </Field>
      <Field id="description" label={t("support.new.description")} hint={t("support.new.descriptionHint")} error={err("description")}>
        {(p) => <textarea {...p} name="description" rows={6} required minLength={10} maxLength={5000} className={`py-3 ${control}`} />}
      </Field>
      <SubmitButton variant="primary">
        <Send aria-hidden className="rtl:-scale-x-100" />
        {t("support.new.submit")}
      </SubmitButton>
    </form>
  );
}

export function ReplyForm({ ticketId }: { ticketId: string }) {
  const t = useTranslations();
  const [state, action] = useActionState(replyToMyTicket, idle);
  const error = state.errors?.body ? t(state.errors.body) : undefined;
  return (
    <form action={action} noValidate className="flex flex-col gap-3">
      {state.message ? <FormMessage tone="error">{t(state.message)}</FormMessage> : null}
      <input type="hidden" name="ticketId" value={ticketId} />
      <Field id="body" label={t("support.ticket.reply")} error={error}>
        {(p) => <textarea {...p} name="body" rows={4} required minLength={2} maxLength={5000} className={`py-3 ${control}`} />}
      </Field>
      <SubmitButton variant="secondary">{t("support.ticket.send")}</SubmitButton>
    </form>
  );
}
