import { Suspense, use } from "react";
import { setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { AuthLayoutSkeleton } from "@/components/layout/AuthLayout";
import { SignInForm } from "./SignInForm";

export default function SignIn({ params }: PageProps<"/[locale]/sign-in">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <Suspense fallback={<AuthLayoutSkeleton />}>
      <SignInForm />
    </Suspense>
  );
}
