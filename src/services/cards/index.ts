import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { idempotencyKeySchema } from "@/services/ledger";
import { toLedgerError } from "@/services/ledger/errors";

export const DEMO_MERCHANTS = ["hotel", "restaurant", "groceries", "transport", "pharmacy"] as const;
export type DemoMerchant = (typeof DEMO_MERCHANTS)[number];

/**
 * Simulated card payment from the card's wallet. Never a real payment: there is no card network,
 * issuer or merchant behind it. userId MUST come from the session, never from the form.
 */
export async function postDemoCardPayment(input: {
  userId: string;
  cardId: string;
  merchant: DemoMerchant;
  amountMinor: bigint;
  idempotencyKey: string;
}) {
  const { data, error } = await createSupabaseServiceClient().rpc("post_demo_card_payment", {
    p_user_id: input.userId,
    p_card_id: input.cardId,
    p_merchant_key: input.merchant,
    p_amount_minor: input.amountMinor.toString(),
    p_idempotency_key: idempotencyKeySchema.parse(input.idempotencyKey),
  });
  if (error) throw toLedgerError(error);
  return data as { transaction_id: string };
}
