import { Suspense, use } from "react";
import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { getViewer, STEP_FOR_STATUS } from "@/features/onboarding/state";
import { AuthLayoutSkeleton } from "@/components/layout/AuthLayout";

/** Entry point: signed out -> welcome; signed in -> wherever onboarding says. */
export default function Root({ params }: PageProps<"/[locale]">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <Suspense fallback={<AuthLayoutSkeleton />}>
      <RouteByStatus />
    </Suspense>
  );
}

async function RouteByStatus(): Promise<never> {
  const viewer = await getViewer();
  redirect(viewer ? STEP_FOR_STATUS[viewer.status] : "/welcome");
}
