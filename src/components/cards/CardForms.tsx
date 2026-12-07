"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { CreditCard, Snowflake, Sun, Truck, Zap } from "lucide-react";
import { Field, Input } from "@/components/ui/field";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { changeCard, payWithDemoCard, requestPhysicalCard, requestVirtualCard, type CardState } from "@/features/cards/actions";

const idle: CardState = { status: "idle" };

export function RequestVirtualCardForm() {
  const t = useTranslations();
  const [state, action] = useActionState(requestVirtualCard, idle);
  return (
    <form action={action} className="flex flex-col gap-3">
      {state.error ? <FormMessage tone="error">{t(state.error)}</FormMessage> : null}
      <SubmitButton variant="accent">
        <Zap aria-hidden />
        {t("cards.getVirtual")}
      </SubmitButton>
    </form>
  );
}

export function PhysicalCardForm() {
  const t = useTranslations();
  const [state, action] = useActionState(requestPhysicalCard, idle);
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      {state.error ? <FormMessage tone="error">{t(state.error)}</FormMessage> : null}
      <Field id="line1" label={t("cards.physical.line1")}>
        {(p) => <Input {...p} name="line1" autoComplete="address-line1" required maxLength={200} />}
      </Field>
      <Field id="line2" label={t("cards.physical.line2")}>
        {(p) => <Input {...p} name="line2" autoComplete="address-line2" maxLength={200} />}
      </Field>
      <Field id="city" label={t("cards.physical.city")}>
        {(p) => <Input {...p} name="city" autoComplete="address-level2" required maxLength={100} />}
      </Field>
      <Field id="state" label={t("cards.physical.state")}>
        {(p) => <Input {...p} name="state" autoComplete="address-level1" maxLength={100} />}
      </Field>
      <Field id="country" label={t("cards.physical.country")}>
        {(p) => (
          <select
            {...p}
            name="country"
            defaultValue="NG"
            autoComplete="country"
            className="h-12 rounded-[var(--radius-control)] border border-border bg-surface px-4 text-base"
          >
            <option value="NG">{t("cards.physical.countries.NG")}</option>
            <option value="SA">{t("cards.physical.countries.SA")}</option>
          </select>
        )}
      </Field>
      <SubmitButton variant="accent">
        <Truck aria-hidden />
        {t("cards.physical.submit")}
      </SubmitButton>
    </form>
  );
}

type Change = "freeze" | "unfreeze" | "advance" | "activate";
const ICON: Record<Change, typeof Snowflake> = { freeze: Snowflake, unfreeze: Sun, advance: Truck, activate: CreditCard };
const LABEL: Record<Change, string> = {
  freeze: "cards.freeze",
  unfreeze: "cards.unfreeze",
  advance: "cards.delivery.next",
  activate: "cards.delivery.activate",
};

/** One button that changes the card; the database decides whether the change is allowed. */
export function CardChangeButton({ cardId, change, variant = "secondary" }: { cardId: string; change: Change; variant?: "secondary" | "accent" | "ghost" }) {
  const t = useTranslations();
  const [state, action] = useActionState(changeCard, idle);
  const Icon = ICON[change];
  return (
    <form action={action} className="flex flex-col gap-2">
      {state.error ? <FormMessage tone="error">{t(state.error)}</FormMessage> : null}
      <input type="hidden" name="cardId" value={cardId} />
      <input type="hidden" name="change" value={change} />
      <SubmitButton variant={variant}>
        <Icon aria-hidden />
        {t(LABEL[change])}
      </SubmitButton>
    </form>
  );
}

export const MERCHANTS = ["hotel", "restaurant", "groceries", "transport", "pharmacy"] as const;

export function DemoPaymentForm({ cardId, idempotencyKey }: { cardId: string; idempotencyKey: string }) {
  const t = useTranslations();
  const [state, action] = useActionState(payWithDemoCard, idle);
  const amountError = state.error === "cards.errors.amountInvalid" || state.error === "cards.errors.tooManyDecimals";
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      {state.error && !amountError ? <FormMessage tone="error">{t(state.error)}</FormMessage> : null}
      <input type="hidden" name="cardId" value={cardId} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <Field id="merchant" label={t("cards.pay.merchant")}>
        {(p) => (
          <select {...p} name="merchant" defaultValue="hotel" className="h-12 rounded-[var(--radius-control)] border border-border bg-surface px-4 text-base">
            {MERCHANTS.map((m) => (
              <option key={m} value={m}>
                {t(`cards.merchants.${m}`)}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field id="pay-amount" label={t("cards.pay.amount")} error={amountError ? t(state.error!) : undefined}>
        {(p) => <Input {...p} name="amount" inputMode="decimal" autoComplete="off" dir="ltr" className="tabular text-start text-xl" required />}
      </Field>
      <SubmitButton variant="accent">{t("cards.pay.submit")}</SubmitButton>
    </form>
  );
}
