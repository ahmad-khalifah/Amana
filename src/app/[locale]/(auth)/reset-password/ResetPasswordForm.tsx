"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Field, Input } from "@/components/ui/field";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { updatePassword, type FormState } from "@/features/auth/actions";

export function ResetPasswordForm() {
  const t = useTranslations("auth");
  const [state, action] = useActionState<FormState, FormData>(updatePassword, { status: "idle" });
  return (
    <AuthLayout title={t("reset.title")}>
      <form action={action} noValidate className="flex flex-col gap-5">
        {state.message ? <FormMessage tone="error">{t(state.message)}</FormMessage> : null}
        <Field
          id="password"
          label={t("reset.password")}
          hint={t("signUp.passwordRules")}
          error={state.errors?.password && t(state.errors.password)}
        >
          {(p) => <Input {...p} name="password" type="password" autoComplete="new-password" dir="ltr" required />}
        </Field>
        <Field id="confirm" label={t("reset.confirm")} error={state.errors?.confirm && t(state.errors.confirm)}>
          {(p) => <Input {...p} name="confirm" type="password" autoComplete="new-password" dir="ltr" required />}
        </Field>
        <SubmitButton>{t("reset.submit")}</SubmitButton>
      </form>
    </AuthLayout>
  );
}
