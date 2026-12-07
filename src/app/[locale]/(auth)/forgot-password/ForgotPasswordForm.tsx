"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Field, Input } from "@/components/ui/field";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { requestPasswordReset, type FormState } from "@/features/auth/actions";

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const [state, action] = useActionState<FormState, FormData>(requestPasswordReset, { status: "idle" });
  const back = (
    <Link href="/sign-in" className="font-semibold text-interactive underline">
      {t("forgot.back")}
    </Link>
  );

  return (
    <AuthLayout title={t("forgot.title")} intro={t("forgot.body")} footer={back}>
      {state.status === "sent" ? (
        <FormMessage tone="info">{t("forgot.sent", { email: state.email ?? "" })}</FormMessage>
      ) : (
        <form action={action} noValidate className="flex flex-col gap-5">
          <Field id="email" label={t("forgot.email")} error={state.errors?.email && t(state.errors.email)}>
            {(p) => <Input {...p} name="email" type="email" autoComplete="email" inputMode="email" dir="ltr" required />}
          </Field>
          <SubmitButton>{t("forgot.submit")}</SubmitButton>
        </form>
      )}
    </AuthLayout>
  );
}
