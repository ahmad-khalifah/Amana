import { Suspense, use } from "react";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { LogOut } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getAccountRecord } from "@/features/settings/queries";
import { signOutEverywhere } from "@/features/settings/actions";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { PasswordForm } from "@/components/settings/SettingsForms";
import { SubmitButton } from "@/components/forms/FormParts";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";

/** Security settings and password management (spec 4.9). */
export default function Security({ params }: PageProps<"/[locale]/profile/security">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <AppShell active="profile">
      <Suspense fallback={<Skeleton className="mx-5 mt-6 h-96" />}>
        <Content />
      </Suspense>
    </AppShell>
  );
}

async function Content() {
  await requireCompletedViewer();
  const [t, format, record] = await Promise.all([getTranslations("settings"), getFormatter(), getAccountRecord()]);
  return (
    <>
      <PageHeader title={t("security.title")} back={{ href: "/profile", label: t("title") }} />
      <div className="flex max-w-xl flex-col gap-4 px-5 pb-10 md:px-8">
        {record?.lastSignInAt ? (
          <p className="text-sm text-muted-foreground">
            {t("security.lastSignIn", { date: format.dateTime(new Date(record.lastSignInAt), { dateStyle: "medium", timeStyle: "short" }) })}
          </p>
        ) : null}
        <Card>
          <h2 className="mb-1 text-lg font-semibold">{t("security.passwordTitle")}</h2>
          <p className="mb-4 text-sm text-muted-foreground">{t("security.passwordIntro")}</p>
          <PasswordForm />
        </Card>
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t("security.everywhereTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("security.everywhereBody")}</p>
          <form action={signOutEverywhere}>
            <SubmitButton variant="secondary">
              <LogOut aria-hidden className="rtl:-scale-x-100" />
              {t("security.everywhereSubmit")}
            </SubmitButton>
          </form>
        </Card>
      </div>
    </>
  );
}
