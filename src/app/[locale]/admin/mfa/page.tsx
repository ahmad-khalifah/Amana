import { Suspense, use } from "react";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { getStaffContext } from "@/lib/auth/require";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AuthLayout, AuthLayoutSkeleton } from "@/components/layout/AuthLayout";
import { MfaForm } from "@/components/admin/MfaForm";
import { nextAfterMfa } from "@/features/admin/mfa";

/** Second factor for staff. Customers never see this page (404). */
export default function AdminMfaPage({ params, searchParams }: PageProps<"/[locale]/admin/mfa">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <Suspense fallback={<AuthLayoutSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/[locale]/admin/mfa">["searchParams"] }) {
  const next = (await searchParams).next;
  const nextKey = typeof next === "string" ? next : undefined;
  const { userId, roles, aal } = await getStaffContext();
  if (!userId) redirect("/sign-in");
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.mfa.listFactors();
  const verified = data?.totp?.[0]?.id ?? null;
  // Staff, or anyone who already has a verified factor; everyone else gets a plain 404.
  if (!roles.length && !verified) notFound();
  if (aal === "aal2") redirect(await nextAfterMfa(nextKey));
  const t = await getTranslations("admin.mfa");
  return (
    <AuthLayout title={verified ? t("enterTitle") : t("setupTitle")}>
      <MfaForm verifiedFactorId={verified} next={nextKey} />
    </AuthLayout>
  );
}
