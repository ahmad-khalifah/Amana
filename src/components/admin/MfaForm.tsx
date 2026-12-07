"use client";

import { useActionState, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Field, Input } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { startEnrolment, verifyCode, type MfaState } from "@/features/admin/mfa";

/** Set up an authenticator app (first time) or enter its current code. */
export function MfaForm({ verifiedFactorId, next }: { verifiedFactorId: string | null; next?: string }) {
  const t = useTranslations("admin.mfa");
  const tAll = useTranslations();
  const [enrolment, setEnrolment] = useState<MfaState | null>(null);
  const [pending, startTransition] = useTransition();
  const initial: MfaState = verifiedFactorId ? { status: "idle", factorId: verifiedFactorId } : { status: "idle" };
  const [state, action] = useActionState(verifyCode, enrolment ?? initial);
  const factorId = state.factorId ?? enrolment?.factorId ?? verifiedFactorId;
  const qr = state.qr ?? enrolment?.qr;
  const secret = state.secret ?? enrolment?.secret;

  if (!factorId) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-base text-muted-foreground">{t("setupIntro")}</p>
        {enrolment?.error ? <FormMessage tone="error">{tAll(enrolment.error)}</FormMessage> : null}
        <Button variant="accent" block disabled={pending} onClick={() => startTransition(async () => setEnrolment(await startEnrolment()))}>
          {t("setup")}
        </Button>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      {qr ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-base">{t("scan")}</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- an SVG data URL from Supabase, not a remote image */}
          <img src={qr} alt={t("qrAlt")} className="size-48 rounded-lg bg-white p-2" />
          <p className="text-sm text-muted-foreground">{t("orKey")}</p>
          <code dir="ltr" className="break-all rounded bg-surface-muted px-3 py-2 text-sm" data-testid="totp-secret">
            {secret}
          </code>
        </div>
      ) : (
        <p className="text-base text-muted-foreground">{next === "reset-password" ? t("resetIntro") : t("enterIntro")}</p>
      )}
      <input type="hidden" name="factorId" value={factorId} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field id="code" label={t("code")} error={state.error ? tAll(state.error) : undefined}>
        {(p) => <Input {...p} name="code" inputMode="numeric" autoComplete="one-time-code" dir="ltr" className="tabular text-start text-xl tracking-[0.3em]" maxLength={7} required />}
      </Field>
      <SubmitButton variant="accent">{t("verify")}</SubmitButton>
    </form>
  );
}
