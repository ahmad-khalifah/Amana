import { Suspense, use } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireOnboardingStep } from "@/features/onboarding/state";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AuthLayout, AuthLayoutSkeleton } from "@/components/layout/AuthLayout";
import { TermsForm } from "./TermsForm";

/** Step 7: terms and privacy consent, recorded with the published version. */
export default function Terms({ params }: PageProps<"/[locale]/onboarding/terms">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <Suspense fallback={<AuthLayoutSkeleton />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireOnboardingStep(["identity_simulated", "terms_accepted"]);
  const t = await getTranslations("onboarding");
  const supabase = await createSupabaseServerClient();
  const { data: version } = await supabase.rpc("current_terms_version");
  return (
    <AuthLayout eyebrow={t("progress", { current: 7, total: 8 })} title={t("terms.title")} intro={t("terms.intro")}>
      <ul className="flex list-disc flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-5 ps-10 text-base">
        <li>{t("terms.point1")}</li>
        <li>{t("terms.point2")}</li>
        <li>{t("terms.point3")}</li>
      </ul>
      <TermsForm version={String(version ?? "")} />
    </AuthLayout>
  );
}
