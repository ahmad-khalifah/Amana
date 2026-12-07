"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AuthorizationError, OPERATIONS, STAFF_ROLES, SUPER_ADMIN, type StaffRole } from "@/lib/auth/require";
import { requireStaffAction } from "./guard";
import { findProfileByEmail, TICKET_STATUSES } from "./queries";
import { MoneyError, parseAmount } from "@/lib/money/money";
import { toLedgerError } from "@/services/ledger/errors";

/**
 * Staff actions. Each checks the role on the server first; the database function checks role and
 * MFA again and writes the audit entry. Nothing here uses the service key.
 */
export interface AdminState {
  status: "idle" | "error" | "done";
  message?: string;
}

const ERRORS: Partial<Record<string, string>> = {
  forbidden: "admin.errors.forbidden",
  reason_required: "admin.errors.reasonRequired",
  not_reversible: "admin.errors.notReversible",
  cannot_reverse_a_reversal: "admin.errors.notReversible",
  transaction_not_found: "admin.errors.notFound",
  idempotency_conflict: "admin.errors.generic",
  cannot_revoke_own_super_admin: "admin.errors.ownSuperAdmin",
  ticket_not_found: "admin.errors.notFound",
  invalid_message: "admin.errors.message",
  profile_not_found: "admin.errors.noSuchUser",
};

async function run(allowed: readonly StaffRole[], fn: string, args: Record<string, unknown>, done: string, paths: string[]): Promise<AdminState> {
  try {
    await requireStaffAction(allowed);
  } catch (e) {
    if (e instanceof AuthorizationError) return { status: "error", message: "admin.errors.forbidden" };
    throw e;
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) return { status: "error", message: ERRORS[toLedgerError(error).code] ?? "admin.errors.generic" };
  for (const p of paths) revalidatePath(p);
  return { status: "done", message: done };
}

const RATE = /^(?:0|[1-9]\d{0,11})(?:\.\d{1,12})?$/;

export async function setDemoRate(_prev: AdminState, form: FormData): Promise<AdminState> {
  const rate = String(form.get("rate") ?? "").trim();
  // Sent to the database as a string: the rate never passes through a JavaScript number.
  if (!RATE.test(rate) || /^0(?:\.0*)?$/.test(rate)) return { status: "error", message: "admin.errors.rate" };
  return run(OPERATIONS, "set_demo_exchange_rate", { p_base: "NGN", p_quote: "SAR", p_rate: rate }, "admin.rates.rateSaved", ["/admin/rates"]);
}

export async function setFeeSchedule(_prev: AdminState, form: FormData): Promise<AdminState> {
  let fixedMinor: bigint;
  try {
    const raw = String(form.get("fixed") ?? "").trim();
    fixedMinor = raw === "0" ? 0n : parseAmount(raw, "NGN");
  } catch (e) {
    if (e instanceof MoneyError) return { status: "error", message: "admin.errors.fee" };
    throw e;
  }
  const bps = z.coerce.number().int().min(0).max(1000).safeParse(form.get("bps"));
  if (!bps.success) return { status: "error", message: "admin.errors.fee" };
  return run(
    OPERATIONS,
    "set_fee_schedule",
    { p_base: "NGN", p_quote: "SAR", p_fixed_minor: fixedMinor.toString(), p_percent_bps: bps.data },
    "admin.rates.feeSaved",
    ["/admin/rates"],
  );
}

const reverseSchema = z.object({
  transactionId: z.uuid(),
  reason: z.string().trim().min(10).max(500),
  idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
  confirm: z.literal("yes"),
});

export async function reverseTransaction(_prev: AdminState, form: FormData): Promise<AdminState> {
  const parsed = reverseSchema.safeParse({
    transactionId: form.get("transactionId"),
    reason: form.get("reason"),
    idempotencyKey: form.get("idempotencyKey"),
    confirm: form.get("confirm"),
  });
  if (!parsed.success) return { status: "error", message: "admin.errors.reasonRequired" };
  const { transactionId, reason, idempotencyKey } = parsed.data;
  return run(
    OPERATIONS,
    "reverse_transaction",
    { p_transaction_id: transactionId, p_reason: reason, p_idempotency_key: idempotencyKey },
    "admin.transactions.reversed",
    [`/admin/transactions/${transactionId}`, "/admin/transactions"],
  );
}

const ticketSchema = z.object({ ticketId: z.uuid(), status: z.enum(TICKET_STATUSES).optional(), assign: z.literal("me").optional() });

export async function updateTicket(_prev: AdminState, form: FormData): Promise<AdminState> {
  const parsed = ticketSchema.safeParse({
    ticketId: form.get("ticketId"),
    status: form.get("status") || undefined,
    assign: form.get("assign") || undefined,
  });
  if (!parsed.success) return { status: "error", message: "admin.errors.generic" };
  const { ticketId, status, assign } = parsed.data;
  return run(
    STAFF_ROLES,
    "admin_update_ticket",
    { p_ticket_id: ticketId, p_status: status ?? null, p_assign_to_me: assign === "me" },
    "admin.support.changesSaved",
    [`/admin/support/${ticketId}`, "/admin/support"],
  );
}

const replySchema = z.object({ ticketId: z.uuid(), body: z.string().trim().min(2).max(5000) });

export async function replyToTicket(_prev: AdminState, form: FormData): Promise<AdminState> {
  const parsed = replySchema.safeParse({ ticketId: form.get("ticketId"), body: form.get("body") });
  if (!parsed.success) return { status: "error", message: "admin.errors.message" };
  return run(
    STAFF_ROLES,
    "admin_reply_ticket",
    { p_ticket_id: parsed.data.ticketId, p_body: parsed.data.body },
    "admin.support.replySent",
    [`/admin/support/${parsed.data.ticketId}`, "/admin/support"],
  );
}

const ROLE = z.enum(["support_agent", "operations_admin", "super_admin"]);

export async function grantStaffRole(_prev: AdminState, form: FormData): Promise<AdminState> {
  const parsed = z.object({ email: z.email(), role: ROLE }).safeParse({ email: form.get("email"), role: form.get("role") });
  if (!parsed.success) return { status: "error", message: "admin.errors.noSuchUser" };
  try {
    await requireStaffAction(SUPER_ADMIN);
  } catch (e) {
    if (e instanceof AuthorizationError) return { status: "error", message: "admin.errors.forbidden" };
    throw e;
  }
  const profile = await findProfileByEmail(parsed.data.email);
  if (!profile) return { status: "error", message: "admin.errors.noSuchUser" };
  return run(SUPER_ADMIN, "grant_role", { p_user_id: profile.id, p_role: parsed.data.role }, "admin.staff.granted", ["/admin/staff"]);
}

export async function revokeStaffRole(_prev: AdminState, form: FormData): Promise<AdminState> {
  const parsed = z.object({ userId: z.uuid(), role: ROLE }).safeParse({ userId: form.get("userId"), role: form.get("role") });
  if (!parsed.success) return { status: "error", message: "admin.errors.generic" };
  return run(SUPER_ADMIN, "revoke_role", { p_user_id: parsed.data.userId, p_role: parsed.data.role }, "admin.staff.revoked", ["/admin/staff"]);
}
