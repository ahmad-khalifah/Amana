import { use } from "react";
import { setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

export default function ForgotPassword({ params }: PageProps<"/[locale]/forgot-password">) {
  setRequestLocale(use(params).locale as AppLocale);
  return <ForgotPasswordForm />;
}
