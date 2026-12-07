"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getWallets } from "@/features/wallet/queries";
import { getQuote } from "./queries";
import { MoneyError, parseAmount } from "@/lib/money/money";
import { createExchangeQuote, executeExchange } from "@/services/fx";
import { LedgerError } from "@/services/ledger/errors";

/**
 * Naira to riyal only: the demo has one corridor. Base and quote currencies are fixed here,
 * never taken from the form. The user id always comes from the session.
 */
const BASE = "NGN" as const;
const QUOTE = "SAR" as const;

export interface ExchangeState {
  status: "idle" | "error";
  error?: string;
}

const ERRORS: Partial<Record<string, string>> = {
  invalid_amount: "exchange.errors.amountInvalid",
  amount_too_small: "exchange.errors.amountTooSmall",
  limit_exceeded: "exchange.errors.limit",
  limits_not_configured: "exchange.errors.rateUnavailable",
  rate_unavailable: "exchange.errors.rateUnavailable",
  insufficient_funds: "exchange.errors.insufficient",
  quote_expired: "exchange.errors.expired",
  quote_already_used: "exchange.errors.used",
  quote_not_found: "exchange.errors.expired",
  rate_limited: "exchange.errors.rateLimited",
};

const errorKey = (e: unknown) => {
  if (e instanceof LedgerError) return ERRORS[e.code] ?? "exchange.errors.generic";
  throw e;
};

async function quoteAndGo(userId: string, sourceMinor: bigint): Promise<ExchangeState> {
  let quoteId: string;
  try {
    const quote = await createExchangeQuote({ userId, base: BASE, quote: QUOTE, sourceMinor });
    // Say so now rather than at confirmation; the ledger still enforces it when posting.
    const naira = (await getWallets()).find((w) => w.currency === BASE)?.balanceMinor ?? 0n;
    if (BigInt(String(quote.total_debit_minor)) > naira) return { status: "error", error: "exchange.errors.insufficient" };
    quoteId = quote.id;
  } catch (e) {
    return { status: "error", error: errorKey(e) };
  }
  redirect(`/exchange/${quoteId}`);
}

export async function requestQuote(_prev: ExchangeState, form: FormData): Promise<ExchangeState> {
  const viewer = await requireCompletedViewer();
  let sourceMinor: bigint;
  try {
    sourceMinor = parseAmount(String(form.get("amount") ?? ""), BASE);
  } catch (e) {
    if (e instanceof MoneyError) {
      return { status: "error", error: e.code === "too_many_decimals" ? "exchange.errors.tooManyDecimals" : "exchange.errors.amountInvalid" };
    }
    throw e;
  }
  return quoteAndGo(viewer.userId, sourceMinor);
}

/** A fresh quote for the same amount as an expired one. */
export async function requote(_prev: ExchangeState, form: FormData): Promise<ExchangeState> {
  const viewer = await requireCompletedViewer();
  const old = await getQuote(String(form.get("quoteId") ?? ""));
  if (!old) redirect("/exchange");
  return quoteAndGo(viewer.userId, old.sourceMinor);
}

const confirmSchema = z.object({
  quoteId: z.uuid(),
  idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
});

export async function confirmExchange(_prev: ExchangeState, form: FormData): Promise<ExchangeState> {
  const viewer = await requireCompletedViewer();
  const parsed = confirmSchema.safeParse({ quoteId: form.get("quoteId"), idempotencyKey: form.get("idempotencyKey") });
  if (!parsed.success) return { status: "error", error: "exchange.errors.generic" };

  let transactionId: string;
  try {
    const posted = await executeExchange({ userId: viewer.userId, ...parsed.data });
    transactionId = z.object({ transaction_id: z.uuid() }).parse(posted).transaction_id;
  } catch (e) {
    return { status: "error", error: errorKey(e) };
  }
  redirect(`/transactions/${transactionId}?exchanged=1`);
}
