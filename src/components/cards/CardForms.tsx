"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";
import { Bus, CreditCard, Hotel, Pill, ShoppingBasket, Snowflake, Sun, Truck, Utensils, Zap } from "lucide-react";
import { Field, Input } from "@/components/ui/field";
import { TILE } from "./tile";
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
export function CardChangeButton({
  cardId,
  change,
  variant = "secondary",
  tile = false,
}: {
  cardId: string;
  change: Change;
  variant?: "secondary" | "accent" | "ghost";
  /** Render as a square tile in the card's action row. */
  tile?: boolean;
}) {
  const t = useTranslations();
  const [state, action] = useActionState(changeCard, idle);
  const Icon = ICON[change];
  return (
    <form action={action} className="flex flex-col gap-2">
      {state.error ? <FormMessage tone="error">{t(state.error)}</FormMessage> : null}
      <input type="hidden" name="cardId" value={cardId} />
      <input type="hidden" name="change" value={change} />
      {tile ? (
        <TileSubmit>
          <Icon aria-hidden />
          {t(LABEL[change])}
        </TileSubmit>
      ) : (
        <SubmitButton variant={variant}>
          <Icon aria-hidden />
          {t(LABEL[change])}
        </SubmitButton>
      )}
    </form>
  );
}

function TileSubmit({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending || undefined} className={TILE}>
      {children}
    </button>
  );
}

export const MERCHANTS = ["hotel", "restaurant", "groceries", "transport", "pharmacy"] as const;
const MERCHANT_ICON: Record<(typeof MERCHANTS)[number], typeof Hotel> = {
  hotel: Hotel,
  restaurant: Utensils,
  groceries: ShoppingBasket,
  transport: Bus,
  pharmacy: Pill,
};

export function DemoPaymentForm({ cardId, idempotencyKey }: { cardId: string; idempotencyKey: string }) {
  const t = useTranslations();
  const [state, action] = useActionState(payWithDemoCard, idle);
  const amountError = state.error === "cards.errors.amountInvalid" || state.error === "cards.errors.tooManyDecimals";
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      {state.error && !amountError ? <FormMessage tone="error">{t(state.error)}</FormMessage> : null}
      <input type="hidden" name="cardId" value={cardId} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-base font-medium">{t("cards.pay.merchant")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {MERCHANTS.map((m, i) => {
            const Icon = MERCHANT_ICON[m];
            return (
              <label
                key={m}
                className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-2xl bg-surface px-3 text-sm font-medium ring-1 ring-border has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:checked]:ring-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring"
              >
                <input type="radio" name="merchant" value={m} defaultChecked={i === 0} className="sr-only" />
                <Icon aria-hidden className="size-5 shrink-0" />
                <span className="min-w-0">{t(`cards.merchants.${m}`)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <Field id="pay-amount" label={t("cards.pay.amount")} error={amountError ? t(state.error!) : undefined}>
        {(p) => <Input {...p} name="amount" inputMode="decimal" autoComplete="off" dir="ltr" className="tabular text-start text-xl" required />}
      </Field>
      <SubmitButton variant="accent">{t("cards.pay.submit")}</SubmitButton>
    </form>
  );
}
