"use client";

import { useActionState, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Field, Input } from "@/components/ui/field";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { MoneyAmount } from "@/components/brand/MoneyAmount";
import { requestQuote, type ExchangeState } from "@/features/exchange/actions";
import { parseAmount } from "@/lib/money/money";
import { computeQuote } from "@/services/fx/quote";

const FIELD_ERRORS = new Set(["exchange.errors.amountInvalid", "exchange.errors.tooManyDecimals", "exchange.errors.amountTooSmall", "exchange.errors.insufficient"]);

/**
 * Amount entry with a live estimate in BigInt, using the same maths as the database.
 * The estimate is only a preview: the next step asks the database for a binding quote.
 */
export function ExchangeForm({
  rate,
  feeFixedMinor,
  feePercentBps,
  balanceMinor,
}: {
  rate: string;
  feeFixedMinor: string;
  feePercentBps: number;
  balanceMinor: string;
}) {
  const t = useTranslations();
  const [state, action] = useActionState<ExchangeState, FormData>(requestQuote, { status: "idle" });
  const [amount, setAmount] = useState("");

  const preview = useMemo(() => {
    try {
      const sourceMinor = parseAmount(amount, "NGN");
      return computeQuote({ base: "NGN", quote: "SAR", sourceMinor, rate, feeFixedMinor: BigInt(feeFixedMinor), feePercentBps });
    } catch {
      return null;
    }
  }, [amount, rate, feeFixedMinor, feePercentBps]);
  const short = preview ? preview.totalDebitMinor > BigInt(balanceMinor) : false;
  const fieldError = state.error && FIELD_ERRORS.has(state.error) ? t(state.error) : short ? t("exchange.errors.insufficient") : undefined;

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      {state.error && !FIELD_ERRORS.has(state.error) ? <FormMessage tone="error">{t(state.error)}</FormMessage> : null}
      <Field id="amount" label={t("exchange.amount")} hint={t("exchange.hint")} error={fieldError}>
        {(p) => (
          <Input
            {...p}
            name="amount"
            inputMode="decimal"
            autoComplete="off"
            dir="ltr"
            className="tabular text-start text-xl"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        )}
      </Field>

      <dl className="flex flex-col divide-y divide-border rounded-[var(--radius-card)] bg-surface-muted px-4" aria-live="polite" data-testid="estimate">
        <div className="flex justify-between gap-4 py-3">
          <dt className="text-muted-foreground">{t("exchange.fee")}</dt>
          <dd className="font-medium">{preview ? <MoneyAmount minor={preview.feeMinor} currency="NGN" /> : "—"}</dd>
        </div>
        <div className="flex justify-between gap-4 py-3">
          <dt className="text-muted-foreground">{t("exchange.total")}</dt>
          <dd className="font-medium">{preview ? <MoneyAmount minor={preview.totalDebitMinor} currency="NGN" /> : "—"}</dd>
        </div>
        <div className="flex justify-between gap-4 py-3">
          <dt className="font-semibold">{t("exchange.receive")}</dt>
          <dd className="text-lg font-semibold">{preview ? <MoneyAmount minor={preview.destinationMinor} currency="SAR" /> : "—"}</dd>
        </div>
      </dl>
      <p className="text-sm text-muted-foreground">{t("exchange.preview")}</p>

      <SubmitButton variant="accent" disabled={short}>
        {t("exchange.getQuote")}
      </SubmitButton>
    </form>
  );
}
