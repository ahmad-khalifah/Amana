import { Suspense, use } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Link from "next/link";
import { LogOut, ShieldCheck } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getStaffContext } from "@/lib/auth/require";
import { signOut } from "@/features/auth/actions";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/brand/LanguageSwitcher";

/** Phase 3 profile: details, language and sign-out. Settings arrive in later phases. */
export default function Profile({ params }: PageProps<"/[locale]/profile">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <AppShell active="profile">
      <Suspense fallback={null}>
        <Content />
      </Suspense>
    </AppShell>
  );
}

async function Content() {
  const viewer = await requireCompletedViewer();
  const t = await getTranslations("ui.profile");
  const ta = await getTranslations("auth");
  const { roles } = await getStaffContext();
  const tAdmin = await getTranslations("admin");
  return (
    <>
      <PageHeader title={t("title")} />
      <div className="flex max-w-xl flex-col gap-4 px-5 md:px-8">
        <Card>
          <dl className="flex flex-col divide-y divide-border">
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted-foreground">{t("email")}</dt>
              <dd dir="ltr" className="truncate">{viewer.email}</dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted-foreground">{t("phone")}</dt>
              <dd dir="ltr" className="tabular">{viewer.phoneNumber}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-muted-foreground">{t("language")}</dt>
              <dd>
                <LanguageSwitcher />
              </dd>
            </div>
          </dl>
        </Card>
        {roles.length ? (
          <Button asChild variant="secondary" block>
            <Link href="/admin">
              <ShieldCheck aria-hidden />
              {tAdmin("badge")}
            </Link>
          </Button>
        ) : null}
        <form action={signOut}>
          <Button type="submit" variant="secondary" block>
            <LogOut aria-hidden className="rtl:-scale-x-100" />
            {ta("signOut")}
          </Button>
        </form>
      </div>
    </>
  );
}
