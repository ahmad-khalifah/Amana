import { Suspense, use } from "react";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CircleCheck } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { requireOnboardingStep } from "@/features/onboarding/state";
import { AuthLayout, AuthLayoutSkeleton } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";

/** Step 8: successful onboarding. */
export default function Done({ params }: PageProps<"/[locale]/onboarding/done">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <Suspense fallback={<AuthLayoutSkeleton />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireOnboardingStep(["completed"]);
  const t = await getTranslations("onboarding");
  return (
    <AuthLayout eyebrow={t("progress", { current: 8, total: 8 })} title={t("done.title")} intro={t("done.body")}>
      <CircleCheck aria-hidden className="size-16 text-success" />
      <p className="rounded-[var(--radius-control)] bg-surface-muted px-4 py-3 text-sm text-muted-foreground">{t("done.demoNote")}</p>
      <Button asChild block>
        <Link href="/home">{t("done.cta")}</Link>
      </Button>
    </AuthLayout>
  );
}
