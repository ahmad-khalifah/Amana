import { Suspense, use } from "react";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { getStaffContext } from "@/lib/auth/require";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AuthLayout, AuthLayoutSkeleton } from "@/components/layout/AuthLayout";
import { MfaForm } from "@/components/admin/MfaForm";

/** Second factor for staff. Customers never see this page (404). */
export default function AdminMfaPage({ params }: PageProps<"/[locale]/admin/mfa">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <Suspense fallback={<AuthLayoutSkeleton />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const { userId, roles, aal } = await getStaffContext();
  if (!userId) redirect("/sign-in");
  if (!roles.length) notFound();
  if (aal === "aal2") redirect("/admin");
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.mfa.listFactors();
  const verified = data?.totp?.[0]?.id ?? null;
  const t = await getTranslations("admin.mfa");
  return (
    <AuthLayout title={verified ? t("enterTitle") : t("setupTitle")}>
      <MfaForm verifiedFactorId={verified} />
    </AuthLayout>
  );
}
