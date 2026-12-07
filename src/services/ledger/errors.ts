/**
 * Business errors raised by the database money functions (SQLSTATE P0001, message "<code>[: detail]").
 * Anything not in this list is treated as an unexpected error: logged server-side, never shown.
 */
export const LEDGER_ERROR_CODES = [
  "idempotency_conflict",
  "live_postings_disabled",
  "rate_limited",
  "invalid_entries",
  "invalid_amount",
  "mode_mismatch",
  "account_not_active",
  "unbalanced_journal",
  "insufficient_funds",
  "limit_exceeded",
  "limits_not_configured",
  "wallet_not_found",
  "email_not_confirmed",
  "rate_unavailable",
  "amount_too_small",
  "quote_not_found",
  "quote_already_used",
  "quote_expired",
  "not_reversible",
  "reason_required",
  "forbidden",
  "card_exists",
  "address_required",
  "card_not_found",
  "card_not_active",
  "card_not_frozen",
  "card_frozen",
  "card_not_delivered",
  "delivery_complete",
  "not_a_demo_delivery",
  "invalid_merchant",
  "transaction_not_found",
  "cannot_reverse_a_reversal",
  "cannot_revoke_own_super_admin",
  "ticket_not_found",
  "invalid_message",
  "profile_not_found",
  "invalid_preferences",
  "invalid_phone",
  "invalid_event",
  "invalid_ticket",
  "ticket_closed",
] as const;

export type LedgerErrorCode = (typeof LEDGER_ERROR_CODES)[number] | "unexpected";

export class LedgerError extends Error {
  constructor(
    public readonly code: LedgerErrorCode,
    public readonly detail?: string,
  ) {
    super(code);
    this.name = "LedgerError";
  }
}

export function toLedgerError(error: { code?: string; message?: string } | null | undefined): LedgerError {
  const message = error?.message ?? "";
  const code = message.split(":")[0].trim();
  if ((LEDGER_ERROR_CODES as readonly string[]).includes(code)) {
    return new LedgerError(code as LedgerErrorCode, message.slice(code.length + 1).trim() || undefined);
  }
  if (error?.code === "42501") return new LedgerError("forbidden");
  return new LedgerError("unexpected");
}
