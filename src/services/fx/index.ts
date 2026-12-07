import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import type { CurrencyCode } from "@/lib/money/currencies";
import { idempotencyKeySchema } from "@/services/ledger";
import { toLedgerError } from "@/services/ledger/errors";

/** Quotes are computed in the database from configured DEMO rates. Never a live FX quote. */
export async function createExchangeQuote(input: {
  userId: string;
  base: CurrencyCode;
  quote: CurrencyCode;
  sourceMinor: bigint;
}) {
  const { data, error } = await createSupabaseServiceClient().rpc("create_exchange_quote", {
    p_user_id: input.userId,
    p_base: input.base,
    p_quote: input.quote,
    p_source_amount_minor: input.sourceMinor.toString(),
  });
  if (error) throw toLedgerError(error);
  return data;
}

export async function executeExchange(input: { userId: string; quoteId: string; idempotencyKey: string }) {
  const { data, error } = await createSupabaseServiceClient().rpc("execute_exchange", {
    p_user_id: input.userId,
    p_quote_id: input.quoteId,
    p_idempotency_key: idempotencyKeySchema.parse(input.idempotencyKey),
  });
  if (error) throw toLedgerError(error);
  return data;
}
