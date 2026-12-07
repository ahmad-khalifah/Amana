"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { MoneyError, parseAmount } from "@/lib/money/money";
import { postDemoDeposit } from "@/services/ledger";
import { LedgerError } from "@/services/ledger/errors";

export interface AddMoneyState {
  status: "idle" | "error";
  error?: string;
}

const formSchema = z.object({
  amount: z.string(),
  idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
});

/**
 * Demo deposit into the naira wallet. The idempotency key is created when the form is rendered,
 * so a double tap or a retried request posts once (ADR-0007). Riyal only arrives by exchange.
 */
export async function addDemoMoney(_prev: AddMoneyState, form: FormData): Promise<AddMoneyState> {
  const viewer = await requireCompletedViewer();
  const parsed = formSchema.safeParse({ amount: form.get("amount"), idempotencyKey: form.get("idempotencyKey") });
  if (!parsed.success) return { status: "error", error: "wallet.errors.generic" };

  let amountMinor: bigint;
  try {
    amountMinor = parseAmount(parsed.data.amount, "NGN");
  } catch (e) {
    if (e instanceof MoneyError) {
      return { status: "error", error: e.code === "too_many_decimals" ? "wallet.errors.tooManyDecimals" : "wallet.errors.amountInvalid" };
    }
    throw e;
  }

  let transactionId: string;
  try {
    const posted = await postDemoDeposit({
      userId: viewer.userId,
      currency: "NGN",
      amountMinor,
      idempotencyKey: parsed.data.idempotencyKey,
    });
    transactionId = posted.transaction_id;
  } catch (e) {
    if (e instanceof LedgerError) {
      const map: Partial<Record<string, string>> = {
        limit_exceeded: "wallet.errors.limit",
        rate_limited: "wallet.errors.rateLimited",
        invalid_amount: "wallet.errors.amountInvalid",
      };
      return { status: "error", error: map[e.code] ?? "wallet.errors.generic" };
    }
    throw e;
  }
  redirect(`/transactions/${transactionId}?added=1`);
}
