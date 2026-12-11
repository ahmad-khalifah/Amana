"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { MailCheck } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Field, Input } from "@/components/ui/field";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { resendConfirmation, signUp, type FormState } from "@/features/auth/actions";

export function SignUpForm({ language }: { language: string }) {
  const t = useTranslations("auth");
  const tp = useTranslations("onboarding");
  const [state, action] = useActionState<FormState, FormData>(signUp, { status: "idle" });
  const [resendState, resend] = useActionState<FormState, FormData>(resendConfirmation, { status: "idle" });

  if (state.status === "sent") {
    return (
      <AuthLayout
        eyebrow={tp("progress", { current: 4, total: 8 })}
        title={t("verify.title")}
        intro={t.rich("verify.body", { email: () => <bdi className="font-semibold text-foreground">{state.email}</bdi> })}
      >
        <MailCheck aria-hidden className="size-14 text-success" />
        {resendState.message ? (
          <FormMessage tone={resendState.status === "error" ? "error" : "info"}>{t(resendState.message)}</FormMessage>
        ) : null}
        <form action={resend}>
          <input type="hidden" name="email" value={state.email} />
          <SubmitButton variant="secondary">{t("verify.resend")}</SubmitButton>
        </form>
        <p className="text-center text-base text-muted-foreground">
          {t("verify.wrongEmail")}{" "}
          <button type="button" onClick={() => window.location.reload()} className="min-h-11 font-semibold text-interactive underline">
            {t("verify.startAgain")}
          </button>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow={tp("progress", { current: 3, total: 8 })}
      title={t("signUp.title")}
      footer={
        <>
          {t("signUp.haveAccount")}{" "}
          <Link href="/sign-in" className="font-semibold text-interactive underline">
            {t("signUp.signInLink")}
          </Link>
        </>
      }
    >
      <form action={action} noValidate className="flex flex-col gap-5">
        {state.message ? <FormMessage tone="error">{t(state.message)}</FormMessage> : null}
        <input type="hidden" name="language" value={language} />
        <Field id="email" label={t("signUp.email")} error={state.errors?.email && t(state.errors.email)}>
          {(p) => <Input {...p} name="email" type="email" autoComplete="email" inputMode="email" dir="ltr" required />}
        </Field>
        <Field
          id="password"
          label={t("signUp.password")}
          hint={t("signUp.passwordRules")}
          error={state.errors?.password && t(state.errors.password)}
        >
          {(p) => <Input {...p} name="password" type="password" autoComplete="new-password" dir="ltr" required />}
        </Field>
        <SubmitButton>{t("signUp.submit")}</SubmitButton>
      </form>
    </AuthLayout>
  );
}
