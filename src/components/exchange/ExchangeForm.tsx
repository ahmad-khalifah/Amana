"use client";

import { useActionState, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Delete } from "lucide-react";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { MoneyAmount } from "@/components/brand/MoneyAmount";
import { requestQuote, type ExchangeState } from "@/features/exchange/actions";
import { formatMoney, parseAmount } from "@/lib/money/money";
import type { AppLocale } from "@/lib/i18n/config";
import { computeQuote, displayRate, quoteUnitInBaseMinor } from "@/services/fx/quote";
import { ExchangePanel, ExchangePanels } from "./CurrencyChip";

const FIELD_ERRORS = new Set(["exchange.errors.amountInvalid", "exchange.errors.tooManyDecimals", "exchange.errors.amountTooSmall", "exchange.errors.insufficient"]);
const MAX_WHOLE_DIGITS = 9;

/** "1234567.5" -> "1,234,567.5" for what the keypad builds. Typed text is left as typed. */
function group(raw: string): string {
  const [whole, fraction] = raw.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

/** Apply one keypad key to the amount text. */
export function pressKey(current: string, key: string): string {
  const raw = current.replace(/,/g, "");
  if (key === "delete") return group(raw.slice(0, -1));
  if (key === ".") return raw.includes(".") ? current : group(raw === "" ? "0." : `${raw}.`);
  const [whole, fraction] = raw.split(".");
  if (fraction !== undefined) return fraction.length >= 2 ? current : group(`${raw}${key}`);
  if (whole === "0") return group(key);
  if (whole.length >= MAX_WHOLE_DIGITS) return current;
  return group(`${raw}${key}`);
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "delete"] as const;

/**
 * Exchange step 1: "you pay" and "you get" panels, the breakdown and a number pad.
 * The estimate uses the same BigInt maths as the database; the next step asks the database for a
 * binding quote. The amount is a real text field, so a hardware keyboard also works.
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
  const locale = useLocale() as AppLocale;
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
  const sarInNaira = formatMoney(quoteUnitInBaseMinor(rate, "NGN"), "NGN", locale);

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      {state.error && !FIELD_ERRORS.has(state.error) ? <FormMessage tone="error">{t(state.error)}</FormMessage> : null}

      <div className="flex flex-col gap-3" data-testid="estimate" aria-live="polite">
        <ExchangePanels
          pay={
            <ExchangePanel
              currency="NGN"
              header={
                <>
                  <span aria-hidden>{t("exchange.youPay")}</span>
                  <label htmlFor="amount" className="sr-only">
                    {t("exchange.amount")}
                  </label>
                  <span className="truncate">
                    {t.rich("exchange.available", { amount: () => <MoneyAmount minor={BigInt(balanceMinor)} currency="NGN" /> })}
                  </span>
                </>
              }
            >
              <input
                id="amount"
                name="amount"
                inputMode="none"
                autoComplete="off"
                dir="ltr"
                placeholder="0"
                aria-invalid={fieldError ? true : undefined}
                aria-describedby={fieldError ? "amount-error amount-hint" : "amount-hint"}
                className="tabular w-full min-w-0 bg-transparent text-end font-display text-[2rem] font-medium leading-tight tracking-tight outline-none placeholder:text-muted-foreground/50 focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-ring"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </ExchangePanel>
          }
          get={
            <ExchangePanel currency="SAR" header={<span>{t("exchange.youGet")}</span>}>
              <span className="block truncate font-display text-[2rem] font-medium leading-tight tracking-tight text-interactive">
                {preview ? <MoneyAmount minor={preview.destinationMinor} currency="SAR" /> : <span className="text-muted-foreground/50">—</span>}
              </span>
            </ExchangePanel>
          }
        />

        {fieldError ? (
          <p id="amount-error" className="text-sm font-medium text-danger">
            {fieldError}
          </p>
        ) : null}

        <dl className="flex flex-col gap-2.5 px-1 text-sm">
          <div className="flex items-start justify-between gap-4">
            <dt className="text-muted-foreground">{t("exchange.rate")}</dt>
            <dd className="flex flex-col items-end">
              <bdi className="tabular font-medium">
                {t("exchange.rateFriendly", { amount: sarInNaira })}
              </bdi>
              <bdi dir="ltr" className="tabular text-xs text-muted-foreground" data-testid="rate">
                1 NGN = {displayRate(rate)} SAR
              </bdi>
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{t("exchange.fee")}</dt>
            <dd className="font-medium">{preview ? <MoneyAmount minor={preview.feeMinor} currency="NGN" /> : "—"}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-border pt-2.5 text-base font-semibold">
            <dt>{t("exchange.total")}</dt>
            <dd>{preview ? <MoneyAmount minor={preview.totalDebitMinor} currency="NGN" /> : "—"}</dd>
          </div>
        </dl>
        <p id="amount-hint" className="px-1 text-xs text-muted-foreground">
          {t("exchange.hint")}
        </p>
      </div>

      <div role="group" aria-label={t("exchange.keypad")} className="grid grid-cols-3" dir="ltr">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setAmount((a) => pressKey(a, key))}
            aria-label={key === "delete" ? t("exchange.keyDelete") : key === "." ? t("exchange.keyDecimal") : undefined}
            className="flex h-12 items-center justify-center rounded-2xl font-display text-2xl font-medium text-foreground transition-colors hover:bg-surface-muted active:bg-surface-muted"
          >
            {key === "delete" ? <Delete aria-hidden className="size-6" /> : key}
          </button>
        ))}
      </div>

      <SubmitButton variant="accent" disabled={short} className="h-14 text-base">
        {t("exchange.getQuote")}
      </SubmitButton>
    </form>
  );
}
