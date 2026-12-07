"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Field, Input } from "@/components/ui/field";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { signIn, type FormState } from "@/features/auth/actions";

export function SignInForm() {
  const t = useTranslations("auth");
  const link = useSearchParams().get("link");
  const [state, action] = useActionState<FormState, FormData>(signIn, { status: "idle" });

  return (
    <AuthLayout
      title={t("signIn.title")}
      footer={
        <>
          {t("signIn.noAccount")}{" "}
          <Link href="/sign-up" className="font-semibold text-interactive underline">
            {t("signIn.createLink")}
          </Link>
        </>
      }
    >
      <form action={action} noValidate className="flex flex-col gap-5">
        {state.message ? (
          <FormMessage tone="error">{t(state.message)}</FormMessage>
        ) : link === "expired" || link === "invalid" ? (
          <FormMessage tone="error">{t(link === "expired" ? "signIn.linkExpired" : "signIn.linkInvalid")}</FormMessage>
        ) : null}
        <Field id="email" label={t("signIn.email")} error={state.errors?.email && t(state.errors.email)}>
          {(p) => (
            <Input {...p} name="email" type="email" autoComplete="email" inputMode="email" dir="ltr" defaultValue={state.email} required />
          )}
        </Field>
        <Field id="password" label={t("signIn.password")} error={state.errors?.password && t(state.errors.password)}>
          {(p) => <Input {...p} name="password" type="password" autoComplete="current-password" dir="ltr" required />}
        </Field>
        <SubmitButton>{t("signIn.submit")}</SubmitButton>
        <Link href="/forgot-password" className="text-center text-base font-semibold text-interactive underline">
          {t("signIn.forgot")}
        </Link>
      </form>
    </AuthLayout>
  );
}
