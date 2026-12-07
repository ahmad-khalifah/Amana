import { Suspense, use } from "react";
import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { getViewer, STEP_FOR_STATUS } from "@/features/onboarding/state";
import { AuthLayoutSkeleton } from "@/components/layout/AuthLayout";

/** Sends the signed-in person to the onboarding step their status allows. */
export default function OnboardingIndex({ params }: PageProps<"/[locale]/onboarding">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <Suspense fallback={<AuthLayoutSkeleton />}>
      <Route />
    </Suspense>
  );
}

async function Route(): Promise<never> {
  const viewer = await getViewer();
  redirect(viewer ? STEP_FOR_STATUS[viewer.status] : "/sign-in");
}
