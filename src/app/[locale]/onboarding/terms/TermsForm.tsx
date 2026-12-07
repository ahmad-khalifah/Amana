"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { acceptTerms, type StepState } from "@/features/onboarding/actions";

export function TermsForm({ version }: { version: string }) {
  const t = useTranslations("onboarding");
  const [state, action] = useActionState<StepState, FormData>(acceptTerms, { status: "idle" });
  const error = state.errors?.agree ? t(state.errors.agree) : undefined;
  return (
    <form action={action} className="flex flex-col gap-5">
      {state.message ? <FormMessage tone="error">{t(state.message)}</FormMessage> : null}
      <input type="hidden" name="version" value={version} />
      <div className="flex flex-col gap-2">
        <label className="flex items-start gap-3 text-base">
          <input
            type="checkbox"
            name="agree"
            className="mt-1 size-6 shrink-0 accent-[var(--color-primary)]"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "agree-error" : undefined}
          />
          <span>{t("terms.agree", { version })}</span>
        </label>
        {error ? (
          <p id="agree-error" role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
      </div>
      <SubmitButton>{t("terms.submit")}</SubmitButton>
    </form>
  );
}
