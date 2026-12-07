import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isCurrencyCode, type CurrencyCode } from "@/lib/money/currencies";

/** Everything here reads as the signed-in customer, through RLS and the get_/list_my_* functions. */

export interface WalletView {
  walletId: string;
  currency: CurrencyCode;
  status: string;
  balanceMinor: bigint;
}

import type { TransactionType } from "./types";
export type { TransactionType } from "./types";

export interface TransactionView {
  id: string;
  reference: string;
  type: TransactionType;
  status: "pending" | "successful" | "failed" | "reversed";
  descriptionKey: string;
  descriptionParams: Record<string, string>;
  primaryAmountMinor: bigint;
  primaryCurrency: CurrencyCode;
  movements: { currency: CurrencyCode; netMinor: bigint }[];
  createdAt: string;
  completedAt: string | null;
}

const big = (v: unknown) => BigInt(String(v ?? 0));

type Row = {
  transaction_id: string;
  reference: string;
  transaction_type: TransactionType;
  status: TransactionView["status"];
  description_key: string;
  description_params: Record<string, unknown> | null;
  primary_amount_minor: number | string;
  primary_currency: string;
  movements: { currency: string; net_minor: string | number }[] | null;
  created_at: string;
  completed_at: string | null;
};

/** Maps rows from list_my_transactions, get_my_transaction and list_my_card_transactions. */
export function toTransactionViews(rows: unknown): TransactionView[] {
  return ((rows ?? []) as Row[]).map(toView);
}

function toView(r: Row): TransactionView {
  return {
    id: r.transaction_id,
    reference: r.reference,
    type: r.transaction_type,
    status: r.status,
    descriptionKey: r.description_key,
    descriptionParams: Object.fromEntries(Object.entries(r.description_params ?? {}).map(([k, v]) => [k, String(v)])),
    primaryAmountMinor: big(r.primary_amount_minor),
    primaryCurrency: r.primary_currency as CurrencyCode,
    movements: (r.movements ?? []).map((m) => ({ currency: m.currency as CurrencyCode, netMinor: big(m.net_minor) })),
    createdAt: r.created_at,
    completedAt: r.completed_at,
  };
}

export async function getWallets(): Promise<WalletView[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_my_wallets");
  if (error) throw new Error("wallets_unavailable");
  return (data ?? [])
    .filter((w: { currency: string }) => isCurrencyCode(w.currency))
    .map((w: { wallet_id: string; currency: string; status: string; balance_minor: number | string }) => ({
      walletId: w.wallet_id,
      currency: w.currency as CurrencyCode,
      status: w.status,
      balanceMinor: big(w.balance_minor),
    }));
}

export interface TransactionFilters {
  limit?: number;
  before?: { createdAt: string; id: string };
  currency?: CurrencyCode;
  type?: TransactionType;
}

export async function listTransactions(filters: TransactionFilters = {}): Promise<TransactionView[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("list_my_transactions", {
    p_limit: filters.limit ?? 20,
    p_before: filters.before?.createdAt ?? null,
    p_before_id: filters.before?.id ?? null,
    p_currency: filters.currency ?? null,
    p_type: filters.type ?? null,
  });
  if (error) throw new Error("transactions_unavailable");
  return (data as Row[]).map(toView);
}

export async function getTransaction(id: string): Promise<TransactionView | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_my_transaction", { p_transaction_id: id });
  if (error) throw new Error("transaction_unavailable");
  const row = (data as Row[])[0];
  if (!row) return null;
  // get_my_transaction returns net_minor as a number; normalise through the same mapper.
  return toView(row);
}

/** Latest demo rate for display-only estimates (never for moving money). */
export async function getDemoRate(base: CurrencyCode, quote: CurrencyCode): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("exchange_rates")
    .select("rate")
    .eq("base_currency", base)
    .eq("quote_currency", quote)
    .lte("effective_at", new Date().toISOString())
    .order("effective_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? String(data.rate) : null;
}
