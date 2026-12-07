import { use } from "react";
import { setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { SignUpForm } from "./SignUpForm";

/** Onboarding steps 3 and 4: account registration, then "check your email". */
export default function SignUp({ params }: PageProps<"/[locale]/sign-up">) {
  const { locale } = use(params);
  setRequestLocale(locale as AppLocale);
  return <SignUpForm language={locale} />;
}
