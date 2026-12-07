"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { toLedgerError } from "@/services/ledger/errors";
import { TICKET_CATEGORIES } from "./categories";

/**
 * Support centre actions (spec 4.10). Tickets and replies go through database functions that
 * check ownership, length and rate limits, and write the audit trail.
 */
export interface SupportState {
  status: "idle" | "error";
  errors?: Partial<Record<string, string>>;
  message?: string;
}

const ERRORS: Partial<Record<string, string>> = {
  rate_limited: "support.errors.rateLimited",
  transaction_not_found: "support.errors.transactionNotFound",
  ticket_closed: "support.errors.closed",
  ticket_not_found: "support.errors.notFound",
};

const ticketSchema = z
  .object({
    category: z.enum(TICKET_CATEGORIES, { error: "support.errors.category" }),
    transactionId: z.uuid().optional(),
    subject: z.string().trim().min(3, { error: "support.errors.subject" }).max(200, { error: "support.errors.subject" }),
    description: z.string().trim().min(10, { error: "support.errors.description" }).max(5000, { error: "support.errors.description" }),
  })
  .refine((v) => !v.transactionId || v.category === "transaction_issue", { path: ["transactionId"], error: "support.errors.category" });

export async function openTicket(_prev: SupportState, form: FormData): Promise<SupportState> {
  await requireCompletedViewer();
  const parsed = ticketSchema.safeParse({
    category: form.get("category"),
    transactionId: form.get("transactionId") || undefined,
    subject: form.get("subject") ?? "",
    description: form.get("description") ?? "",
  });
  if (!parsed.success) {
    const errors: Partial<Record<string, string>> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { status: "error", errors };
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_support_ticket", {
    p_category: parsed.data.category,
    p_subject: parsed.data.subject,
    p_description: parsed.data.description,
    p_related_transaction_id: parsed.data.transactionId ?? null,
  });
  if (error) return { status: "error", message: ERRORS[toLedgerError(error).code] ?? "support.errors.generic" };
  redirect(`/support/${data as string}?new=1`);
}

const replySchema = z.object({
  ticketId: z.uuid(),
  body: z.string().trim().min(2, { error: "support.errors.message" }).max(5000, { error: "support.errors.message" }),
});

export async function replyToMyTicket(_prev: SupportState, form: FormData): Promise<SupportState> {
  await requireCompletedViewer();
  const parsed = replySchema.safeParse({ ticketId: form.get("ticketId"), body: form.get("body") ?? "" });
  if (!parsed.success) return { status: "error", errors: { body: "support.errors.message" } };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("reply_to_my_ticket", { p_ticket_id: parsed.data.ticketId, p_body: parsed.data.body });
  if (error) return { status: "error", message: ERRORS[toLedgerError(error).code] ?? "support.errors.generic" };
  revalidatePath(`/support/${parsed.data.ticketId}`);
  redirect(`/support/${parsed.data.ticketId}?sent=1`);
}
