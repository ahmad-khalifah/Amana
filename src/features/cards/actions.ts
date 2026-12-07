"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { MoneyError, parseAmount } from "@/lib/money/money";
import { DEMO_MERCHANTS, postDemoCardPayment } from "@/services/cards";
import { LedgerError, toLedgerError } from "@/services/ledger/errors";

/**
 * Card actions. Requests, freezing and delivery steps run as the signed-in customer through
 * functions that use auth.uid(); payments run on the server with the session user id.
 */
export interface CardState {
  status: "idle" | "error";
  error?: string;
}

const ERRORS: Partial<Record<string, string>> = {
  card_exists: "cards.errors.cardExists",
  address_required: "cards.errors.addressRequired",
  card_not_found: "cards.errors.notFound",
  card_not_active: "cards.errors.notActive",
  card_not_frozen: "cards.errors.notActive",
  card_frozen: "cards.errors.frozen",
  card_not_delivered: "cards.errors.notDelivered",
  delivery_complete: "cards.errors.deliveryComplete",
  invalid_merchant: "cards.errors.invalidMerchant",
  invalid_amount: "cards.errors.amountInvalid",
  insufficient_funds: "cards.errors.insufficient",
  limit_exceeded: "cards.errors.limit",
  rate_limited: "cards.errors.rateLimited",
};
const errorKey = (e: LedgerError) => ERRORS[e.code] ?? "cards.errors.generic";

const uuid = z.uuid();

async function callAsCustomer(fn: string, args: Record<string, unknown>): Promise<{ id: string } | CardState> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { status: "error", error: errorKey(toLedgerError(error)) };
  return data as { id: string };
}

export async function requestVirtualCard(): Promise<CardState> {
  await requireCompletedViewer();
  const result = await callAsCustomer("request_demo_card", { p_card_type: "virtual" });
  if ("status" in result) return result;
  redirect(`/cards/${result.id}?new=1`);
}

const addressSchema = z.object({
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().max(100).optional(),
  country: z.enum(["NG", "SA"]),
});

export async function requestPhysicalCard(_prev: CardState, form: FormData): Promise<CardState> {
  await requireCompletedViewer();
  const parsed = addressSchema.safeParse({
    line1: form.get("line1") ?? "",
    line2: form.get("line2") || undefined,
    city: form.get("city") ?? "",
    state: form.get("state") || undefined,
    country: form.get("country"),
  });
  if (!parsed.success) return { status: "error", error: "cards.errors.addressRequired" };
  const a = parsed.data;
  const result = await callAsCustomer("request_demo_card", {
    p_card_type: "physical",
    p_address_line1: a.line1,
    p_address_line2: a.line2 ?? null,
    p_city: a.city,
    p_state_region: a.state ?? null,
    p_country: a.country,
  });
  if ("status" in result) return result;
  redirect(`/cards/${result.id}?new=1`);
}

/** Freeze, unfreeze, next demo delivery step, or activate: one form, the action in a hidden field. */
const changeSchema = z.object({
  cardId: uuid,
  change: z.enum(["freeze", "unfreeze", "advance", "activate"]),
});

export async function changeCard(_prev: CardState, form: FormData): Promise<CardState> {
  await requireCompletedViewer();
  const parsed = changeSchema.safeParse({ cardId: form.get("cardId"), change: form.get("change") });
  if (!parsed.success) return { status: "error", error: "cards.errors.generic" };
  const { cardId, change } = parsed.data;
  const result =
    change === "freeze" || change === "unfreeze"
      ? await callAsCustomer("set_card_frozen", { p_card_id: cardId, p_frozen: change === "freeze" })
      : await callAsCustomer(change === "advance" ? "advance_demo_card_delivery" : "activate_card", { p_card_id: cardId });
  if ("status" in result) return result;
  revalidatePath(`/cards/${cardId}`);
  revalidatePath("/cards");
  return { status: "idle" };
}

const paySchema = z.object({
  cardId: uuid,
  merchant: z.enum(DEMO_MERCHANTS),
  amount: z.string(),
  idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
});

export async function payWithDemoCard(_prev: CardState, form: FormData): Promise<CardState> {
  const viewer = await requireCompletedViewer();
  const parsed = paySchema.safeParse({
    cardId: form.get("cardId"),
    merchant: form.get("merchant"),
    amount: form.get("amount"),
    idempotencyKey: form.get("idempotencyKey"),
  });
  if (!parsed.success) return { status: "error", error: "cards.errors.invalidMerchant" };

  let amountMinor: bigint;
  try {
    amountMinor = parseAmount(parsed.data.amount, "SAR");
  } catch (e) {
    if (e instanceof MoneyError) {
      return { status: "error", error: e.code === "too_many_decimals" ? "cards.errors.tooManyDecimals" : "cards.errors.amountInvalid" };
    }
    throw e;
  }

  let transactionId: string;
  try {
    const posted = await postDemoCardPayment({
      userId: viewer.userId,
      cardId: parsed.data.cardId,
      merchant: parsed.data.merchant,
      amountMinor,
      idempotencyKey: parsed.data.idempotencyKey,
    });
    transactionId = uuid.parse(posted.transaction_id);
  } catch (e) {
    if (e instanceof LedgerError) return { status: "error", error: errorKey(e) };
    throw e;
  }
  redirect(`/transactions/${transactionId}?paid=1`);
}
