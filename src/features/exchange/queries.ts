import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CurrencyCode } from "@/lib/money/currencies";

/** Demo rate and fee in force now, read through RLS. Used for the preview only; the database quotes. */
export interface ExchangeTerms {
  rate: string;
  feeFixedMinor: string;
  feePercentBps: number;
}

export async function getExchangeTerms(base: CurrencyCode, quote: CurrencyCode): Promise<ExchangeTerms | null> {
  const supabase = await createSupabaseServerClient();
  const now = new Date().toISOString();
  const [rate, fee] = await Promise.all([
    supabase
      .from("exchange_rates")
      .select("rate")
      .eq("base_currency", base)
      .eq("quote_currency", quote)
      .lte("effective_at", now)
      .order("effective_at", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("fee_schedules")
      .select("fixed_minor, percent_bps")
      .eq("base_currency", base)
      .eq("quote_currency", quote)
      .lte("effective_at", now)
      .order("effective_at", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (!rate.data) return null;
  return {
    rate: String(rate.data.rate),
    feeFixedMinor: String(fee.data?.fixed_minor ?? 0),
    feePercentBps: Number(fee.data?.percent_bps ?? 0),
  };
}

export interface QuoteView {
  id: string;
  base: CurrencyCode;
  quote: CurrencyCode;
  sourceMinor: bigint;
  feeMinor: bigint;
  totalDebitMinor: bigint;
  destinationMinor: bigint;
  rate: string;
  expiresAt: string;
  /** Seconds left when read, measured on the server so the device clock doesn't matter. */
  secondsLeft: number;
  consumedAt: string | null;
  transactionId: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The caller's own quote (RLS: quotes_read_own), or null. */
export async function getQuote(id: string): Promise<QuoteView | null> {
  if (!UUID.test(id)) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("exchange_quotes")
    .select(
      "id, base_currency, quote_currency, source_amount_minor, fee_minor, total_debit_minor, destination_amount_minor, rate, expires_at, consumed_at, transaction_id",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("quote_unavailable");
  if (!data) return null;
  return {
    id: data.id,
    base: data.base_currency as CurrencyCode,
    quote: data.quote_currency as CurrencyCode,
    sourceMinor: BigInt(String(data.source_amount_minor)),
    feeMinor: BigInt(String(data.fee_minor)),
    totalDebitMinor: BigInt(String(data.total_debit_minor)),
    destinationMinor: BigInt(String(data.destination_amount_minor)),
    rate: String(data.rate),
    expiresAt: data.expires_at,
    secondsLeft: Math.max(0, Math.floor((Date.parse(data.expires_at) - Date.now()) / 1000)),
    consumedAt: data.consumed_at,
    transactionId: data.transaction_id,
  };
}
