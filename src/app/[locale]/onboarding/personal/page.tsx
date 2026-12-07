import { Suspense, use } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireOnboardingStep } from "@/features/onboarding/state";
import { AuthLayout, AuthLayoutSkeleton } from "@/components/layout/AuthLayout";
import { PersonalForm } from "./PersonalForm";

/** Step 5: personal information. */
export default function Personal({ params }: PageProps<"/[locale]/onboarding/personal">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <Suspense fallback={<AuthLayoutSkeleton />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const viewer = await requireOnboardingStep(["email_verified", "personal_info_completed"]);
  const t = await getTranslations("onboarding");
  return (
    <AuthLayout eyebrow={t("progress", { current: 5, total: 8 })} title={t("personal.title")} intro={t("personal.body")}>
      <PersonalForm defaultName={viewer.fullName ?? ""} defaultCountry={viewer.country} />
    </AuthLayout>
  );
}
