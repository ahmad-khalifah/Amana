"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Field, Input } from "@/components/ui/field";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { addDemoMoney, type AddMoneyState } from "@/features/wallet/actions";

export function AddMoneyForm({ idempotencyKey }: { idempotencyKey: string }) {
  const t = useTranslations();
  const [state, action] = useActionState<AddMoneyState, FormData>(addDemoMoney, { status: "idle" });
  const isFieldError = state.error === "wallet.errors.amountInvalid" || state.error === "wallet.errors.tooManyDecimals";
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      {state.error && !isFieldError ? <FormMessage tone="error">{t(state.error)}</FormMessage> : null}
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <Field id="amount" label={t("wallet.add.amount")} hint={t("wallet.add.hint")} error={isFieldError ? t(state.error!) : undefined}>
        {(p) => <Input {...p} name="amount" inputMode="decimal" autoComplete="off" dir="ltr" className="tabular text-start text-xl" required />}
      </Field>
      <SubmitButton variant="accent">{t("wallet.add.submit")}</SubmitButton>
    </form>
  );
}
