"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Field, Input, Label } from "@/components/ui/field";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { savePersonalInfo, type StepState } from "@/features/onboarding/actions";
import { DIAL_CODES } from "@/features/onboarding/phone";

const COUNTRIES = Object.keys(DIAL_CODES) as (keyof typeof DIAL_CODES)[];
const select =
  "h-12 w-full appearance-none rounded-[var(--radius-control)] border border-border bg-surface px-4 text-base text-foreground";

export function PersonalForm({ defaultName, defaultCountry }: { defaultName: string; defaultCountry: string }) {
  const t = useTranslations("onboarding");
  const [state, action] = useActionState<StepState, FormData>(savePersonalInfo, { status: "idle" });
  const err = (k: string) => (state.errors?.[k] ? t(state.errors[k]!) : undefined);

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      {state.message ? <FormMessage tone="error">{t(state.message)}</FormMessage> : null}
      <Field id="fullName" label={t("personal.fullName")} error={err("fullName")}>
        {(p) => <Input {...p} name="fullName" autoComplete="name" defaultValue={defaultName} required />}
      </Field>

      <div className="flex flex-col gap-2">
        <Label htmlFor="phone">{t("personal.phone")}</Label>
        <div className="flex gap-2" dir="ltr">
          <label className="w-32 shrink-0">
            <span className="sr-only">{t("personal.dialCode")}</span>
            <select name="dialCountry" defaultValue="NG" className={select}>
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  +{DIAL_CODES[c]} {c}
                </option>
              ))}
            </select>
          </label>
          <Input
            id="phone"
            name="phone"
            type="tel"
            autoComplete="tel-national"
            inputMode="tel"
            aria-describedby={err("phone") ? "phone-error" : "phone-hint"}
            aria-invalid={err("phone") ? true : undefined}
            required
          />
        </div>
        {err("phone") ? (
          <p id="phone-error" role="alert" className="text-sm font-medium text-danger">
            {err("phone")}
          </p>
        ) : (
          <p id="phone-hint" className="text-sm text-muted-foreground">
            {t("personal.phoneHint")}
          </p>
        )}
      </div>

      <Field id="country" label={t("personal.country")} error={err("country")}>
        {(p) => (
          <select {...p} name="country" defaultValue={COUNTRIES.includes(defaultCountry as never) ? defaultCountry : "NG"} className={select}>
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {t(`countries.${c}`)}
              </option>
            ))}
          </select>
        )}
      </Field>
      <SubmitButton>{t("personal.submit")}</SubmitButton>
    </form>
  );
}
