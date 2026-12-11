import { Suspense, use } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MailCheck } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { requireOnboardingStep } from "@/features/onboarding/state";
import { AuthLayout, AuthLayoutSkeleton } from "@/components/layout/AuthLayout";
import { ResendForm } from "./ResendForm";

/** Step 4 for someone signed in whose email is not confirmed yet. */
export default function VerifyEmail({ params }: PageProps<"/[locale]/onboarding/verify-email">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <Suspense fallback={<AuthLayoutSkeleton />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const viewer = await requireOnboardingStep(["started"]);
  const t = await getTranslations("auth.verify");
  const tp = await getTranslations("onboarding");
  return (
    <AuthLayout eyebrow={tp("progress", { current: 4, total: 8 })} title={t("title")} intro={t("body", { email: viewer.email })}>
      <MailCheck aria-hidden className="size-14 text-success" />
      <ResendForm email={viewer.email} />
    </AuthLayout>
  );
}
