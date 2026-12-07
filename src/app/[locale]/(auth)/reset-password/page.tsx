import { Suspense, use } from "react";
import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AuthLayoutSkeleton } from "@/components/layout/AuthLayout";
import { ResetPasswordForm } from "./ResetPasswordForm";

/** Reached from the recovery email link, which signs the person in for this one purpose. */
export default function ResetPassword({ params }: PageProps<"/[locale]/reset-password">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <Suspense fallback={<AuthLayoutSkeleton />}>
      <RequireSession />
    </Suspense>
  );
}

async function RequireSession() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/sign-in?link=expired");
  // Accounts with two-step sign-in can only change their password after entering a code.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") redirect("/admin/mfa?next=reset-password");
  return <ResetPasswordForm />;
}
