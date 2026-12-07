import "server-only";
import { z } from "zod";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import type { CurrencyCode } from "@/lib/money/currencies";
import { toLedgerError } from "./errors";

/**
 * Server-only entry points to the database money functions.
 * userId MUST come from requireUser(), never from form or URL input.
 * Amounts cross the wire as strings so no value is ever squeezed through a JS number.
 */

export const idempotencyKeySchema = z.string().min(8).max(128).regex(/^[A-Za-z0-9_-]+$/);

const postedSchema = z.object({
  transaction_id: z.uuid(),
  reference: z.string(),
  transaction_type: z.string(),
  status: z.enum(["pending", "successful", "failed", "reversed"]),
  mode: z.enum(["demo", "live"]),
  primary_amount_minor: z.union([z.number(), z.string()]).transform((v) => BigInt(v)),
  primary_currency: z.string(),
  created_at: z.string(),
});
export type PostedTransaction = z.infer<typeof postedSchema>;

export async function openDemoWallets(userId: string) {
  const { data, error } = await createSupabaseServiceClient().rpc("open_demo_wallets", { p_user_id: userId });
  if (error) throw toLedgerError(error);
  return data;
}

export async function postDemoDeposit(input: {
  userId: string;
  currency: CurrencyCode;
  amountMinor: bigint;
  idempotencyKey: string;
}): Promise<PostedTransaction> {
  const { data, error } = await createSupabaseServiceClient().rpc("post_demo_deposit", {
    p_user_id: input.userId,
    p_currency: input.currency,
    p_amount_minor: input.amountMinor.toString(),
    p_idempotency_key: idempotencyKeySchema.parse(input.idempotencyKey),
  });
  if (error) throw toLedgerError(error);
  return postedSchema.parse(data);
}
