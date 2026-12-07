"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { runSimulatedIdentityCheck, type StepState } from "@/features/onboarding/actions";

export function IdentityForm() {
  const t = useTranslations("onboarding");
  const [state, action] = useActionState<StepState, FormData>(runSimulatedIdentityCheck, { status: "idle" });
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.message ? <FormMessage tone="error">{t(state.message)}</FormMessage> : null}
      <SubmitButton>{t("identity.submit")}</SubmitButton>
    </form>
  );
}
