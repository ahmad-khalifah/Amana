"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { resendConfirmation, type FormState } from "@/features/auth/actions";

export function ResendForm({ email }: { email: string }) {
  const t = useTranslations("auth");
  const [state, action] = useActionState<FormState, FormData>(resendConfirmation, { status: "idle" });
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.message ? <FormMessage tone={state.status === "error" ? "error" : "info"}>{t(state.message)}</FormMessage> : null}
      <input type="hidden" name="email" value={email} />
      <SubmitButton variant="secondary">{t("verify.resend")}</SubmitButton>
    </form>
  );
}
