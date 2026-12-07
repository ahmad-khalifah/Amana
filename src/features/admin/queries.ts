import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Admin reads. Tables with staff RLS policies are read directly; the ledger is read through the
 * admin_* functions, which check role and MFA in the database. Amounts stay as strings or BigInt.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

async function db() {
  return createSupabaseServerClient();
}

function must<T>(r: { data: T | null; error: unknown }, what: string): T {
  if (r.error) throw new Error(`${what}_unavailable`);
  return r.data as T;
}

export interface Overview {
  users_total: number;
  users_by_status: Record<string, number>;
  users_last_7_days: number;
  transactions_last_24_hours: number;
  transactions_by_type_24h: Record<string, number>;
  open_tickets: number;
  cards_by_status: Record<string, number>;
  ledger_balance_mismatches: number;
  ledger_unbalanced_journals: number;
  live_postings_enabled: boolean;
}

export async function getOverview(): Promise<Overview> {
  return must(await (await db()).rpc("admin_overview"), "overview") as Overview;
}

/** Search text safe to place inside a PostgREST or() filter. */
export function cleanSearch(q: string | undefined): string {
  return (q ?? "").normalize("NFC").replace(/[^\p{L}\p{M}\p{N}@._+\- ]/gu, "").trim().slice(0, 80);
}

export const ONBOARDING_STATUSES = ["started", "email_verified", "personal_info_completed", "identity_submitted", "identity_simulated", "terms_accepted", "completed"] as const;

export async function listCustomers(opts: { q?: string; status?: string; page?: number }) {
  const supabase = await db();
  const page = Math.max(0, opts.page ?? 0);
  let query = supabase
    .from("profiles")
    .select("id, email, full_name, phone_number, country, onboarding_status, preferred_language, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(page * 50, page * 50 + 49);
  const q = cleanSearch(opts.q);
  if (q) query = query.or(`email.ilike.%${q}%,full_name.ilike.%${q}%`);
  if (opts.status && (ONBOARDING_STATUSES as readonly string[]).includes(opts.status)) query = query.eq("onboarding_status", opts.status);
  const r = await query;
  return { rows: must(r, "customers") ?? [], total: r.count ?? 0, page };
}

export async function getCustomer(id: string) {
  if (!isUuid(id)) return null;
  const supabase = await db();
  const r = await supabase
    .from("profiles")
    .select("id, email, full_name, phone_number, country, onboarding_status, preferred_language, terms_version, terms_accepted_at, created_at, updated_at")
    .eq("id", id)
    .maybeSingle();
  return must(r, "customer");
}

export interface AdminTransaction {
  transaction_id: string;
  reference: string;
  user_id: string | null;
  user_email: string | null;
  transaction_type: string;
  status: "pending" | "successful" | "failed" | "reversed";
  posting_status: string;
  mode: string;
  primary_amount_minor: number | string;
  primary_currency: string;
  description_key: string;
  description_params: Record<string, unknown>;
  created_at: string;
}

export async function listTransactions(opts: {
  userId?: string;
  type?: string;
  status?: string;
  reference?: string;
  before?: { createdAt: string; id: string };
  limit?: number;
}): Promise<AdminTransaction[]> {
  const supabase = await db();
  const r = await supabase.rpc("admin_list_transactions", {
    p_user_id: opts.userId ?? null,
    p_type: opts.type ?? null,
    p_status: opts.status ?? null,
    p_reference: cleanSearch(opts.reference) || null,
    p_limit: opts.limit ?? 50,
    p_before: opts.before?.createdAt ?? null,
    p_before_id: opts.before?.id ?? null,
  });
  return must(r, "transactions") as AdminTransaction[];
}

export interface AdminTransactionDetail extends Omit<AdminTransaction, "transaction_id"> {
  id: string;
  idempotency_key: string;
  quote_id: string | null;
  reverses_transaction_id: string | null;
  reversed_by: string | null;
  completed_at: string | null;
  entries: { account_type: string; currency: string; direction: "debit" | "credit"; amount_minor: string; wallet_id: string | null }[];
}

export async function getTransaction(id: string): Promise<AdminTransactionDetail | null> {
  if (!isUuid(id)) return null;
  const supabase = await db();
  const r = await supabase.rpc("admin_get_transaction", { p_transaction_id: id });
  if (r.error?.message?.startsWith("transaction_not_found")) return null;
  return must(r, "transaction") as AdminTransactionDetail;
}

export interface AdminWallet {
  wallet_id: string;
  user_id: string;
  user_email: string;
  currency: string;
  mode: string;
  status: string;
  balance_minor: number | string;
  created_at: string;
}

export async function listWallets(opts: { userId?: string; page?: number } = {}): Promise<AdminWallet[]> {
  const supabase = await db();
  const page = Math.max(0, opts.page ?? 0);
  const r = await supabase.rpc("admin_list_wallets", { p_user_id: opts.userId ?? null, p_limit: 100, p_offset: page * 100 });
  return must(r, "wallets") as AdminWallet[];
}

export async function listCards(opts: { userId?: string; status?: string } = {}) {
  const supabase = await db();
  let query = supabase
    .from("cards")
    .select("id, user_id, card_type, card_status, last4, mode, is_fictional, created_at, updated_at, profiles!cards_user_id_fkey(email)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (opts.userId) query = query.eq("user_id", opts.userId);
  if (opts.status) query = query.eq("card_status", opts.status);
  return must(await query, "cards") ?? [];
}

export async function getRatesAndFees() {
  const supabase = await db();
  const [rates, fees] = await Promise.all([
    supabase.from("exchange_rates").select("id, base_currency, quote_currency, rate, source, set_by, effective_at, created_at").order("effective_at", { ascending: false }).limit(20),
    supabase.from("fee_schedules").select("id, base_currency, quote_currency, fixed_minor, percent_bps, effective_at, created_at").order("effective_at", { ascending: false }).limit(20),
  ]);
  return { rates: must(rates, "rates") ?? [], fees: must(fees, "fees") ?? [] };
}

export const TICKET_STATUSES = ["open", "in_progress", "waiting_on_customer", "resolved", "closed"] as const;

export async function listTickets(opts: { status?: string; userId?: string } = {}) {
  const supabase = await db();
  let query = supabase
    .from("support_tickets")
    .select("id, user_id, category, subject, status, assigned_to, related_transaction_id, created_at, updated_at, profiles!support_tickets_user_id_fkey(email)")
    .order("updated_at", { ascending: false })
    .limit(100);
  if (opts.status && (TICKET_STATUSES as readonly string[]).includes(opts.status)) query = query.eq("status", opts.status);
  if (opts.userId) query = query.eq("user_id", opts.userId);
  return must(await query, "tickets") ?? [];
}

export async function getTicket(id: string) {
  if (!isUuid(id)) return null;
  const supabase = await db();
  const [ticket, messages] = await Promise.all([
    supabase
      .from("support_tickets")
      .select("id, user_id, category, subject, description, status, assigned_to, related_transaction_id, created_at, updated_at, profiles!support_tickets_user_id_fkey(email, full_name)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("support_ticket_messages").select("id, author_id, body, is_staff, created_at").eq("ticket_id", id).order("created_at"),
  ]);
  const t = must(ticket, "ticket");
  if (!t) return null;
  return { ticket: t, messages: must(messages, "messages") ?? [] };
}

export async function listAudit(opts: { action?: string; resourceId?: string; beforeId?: number }) {
  const supabase = await db();
  let query = supabase
    .from("audit_logs")
    .select("id, actor_id, actor_role, action, resource_type, resource_id, metadata, created_at")
    .order("id", { ascending: false })
    .limit(100);
  const action = cleanSearch(opts.action).replace(/ /g, "");
  if (action) query = query.like("action", `${action}%`);
  if (opts.resourceId && isUuid(opts.resourceId)) query = query.eq("resource_id", opts.resourceId);
  if (opts.beforeId) query = query.lt("id", opts.beforeId);
  return must(await query, "audit") ?? [];
}

/** Emails for a set of profile ids (actors, assignees), via the staff RLS policy. */
export async function emailsFor(ids: (string | null | undefined)[]): Promise<Record<string, string>> {
  const unique = [...new Set(ids.filter(isUuid))];
  if (!unique.length) return {};
  const supabase = await db();
  const { data } = await supabase.from("profiles").select("id, email").in("id", unique);
  return Object.fromEntries((data ?? []).map((p) => [p.id, p.email as string]));
}

export async function listStaff() {
  const supabase = await db();
  return must(await supabase.rpc("admin_list_staff"), "staff") as { user_id: string; email: string; full_name: string | null; roles: string[]; granted_at: string }[];
}

export async function findProfileByEmail(email: string) {
  const supabase = await db();
  const { data } = await supabase.from("profiles").select("id, email").eq("email", email.trim().toLowerCase()).maybeSingle();
  return data;
}

export async function recordCustomerView(userId: string) {
  const supabase = await db();
  await supabase.rpc("admin_record_customer_view", { p_user_id: userId });
}
