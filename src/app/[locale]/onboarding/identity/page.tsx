import { Suspense, use } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ShieldCheck } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { requireOnboardingStep } from "@/features/onboarding/state";
import { AuthLayout, AuthLayoutSkeleton } from "@/components/layout/AuthLayout";
import { Badge } from "@/components/ui/badge";
import { IdentityForm } from "./IdentityForm";

/** Step 6: identity verification interface. Simulated: nothing is collected or sent. */
export default function Identity({ params }: PageProps<"/[locale]/onboarding/identity">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <Suspense fallback={<AuthLayoutSkeleton />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireOnboardingStep(["personal_info_completed", "identity_submitted"]);
  const t = await getTranslations("onboarding");
  const tc = await getTranslations("common");
  return (
    <AuthLayout eyebrow={t("progress", { current: 6, total: 8 })} title={t("identity.title")} intro={t("identity.body")}>
      <div className="flex flex-col items-start gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-5">
        <ShieldCheck aria-hidden className="size-10 text-success" />
        <Badge tone="demo">{tc("demo.banner")}</Badge>
        <p className="text-base">{t("identity.demoNotice")}</p>
      </div>
      <IdentityForm />
    </AuthLayout>
  );
}
