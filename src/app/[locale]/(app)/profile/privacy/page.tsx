import { Suspense, use } from "react";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getPreferences } from "@/features/settings/queries";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { PreferencesForm, Toggle } from "@/components/settings/SettingsForms";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";

/** Privacy settings (spec 4.9): hide balances, what we keep, and how to close the account. */
export default function Privacy({ params }: PageProps<"/[locale]/profile/privacy">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <AppShell active="profile">
      <Suspense fallback={<Skeleton className="mx-5 mt-6 h-96" />}>
        <Content />
      </Suspense>
    </AppShell>
  );
}

const KEPT = ["details", "activity", "identity", "device"] as const;

async function Content() {
  await requireCompletedViewer();
  const [t, tt, prefs] = await Promise.all([getTranslations("settings.privacy"), getTranslations("settings"), getPreferences()]);
  return (
    <>
      <PageHeader title={t("title")} back={{ href: "/profile", label: tt("title") }} />
      <div className="flex max-w-xl flex-col gap-4 px-5 pb-10 md:px-8">
        <Card>
          <PreferencesForm prefs={prefs} show={["hideBalances"]}>
            <Toggle name="hideBalances" label={t("hideBalances.label")} hint={t("hideBalances.hint")} defaultChecked={prefs.hideBalances} />
          </PreferencesForm>
        </Card>
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t("keptTitle")}</h2>
          <ul className="flex list-disc flex-col gap-2 ps-5 text-base">
            {KEPT.map((k) => (
              <li key={k}>{t(`kept.${k}`)}</li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">{t("keptNote")}</p>
        </Card>
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t("closeTitle")}</h2>
          <p className="text-base text-muted-foreground">{t("closeBody")}</p>
          <Button asChild variant="secondary" block>
            <Link href="/support/new?category=account&topic=close">{t("closeButton")}</Link>
          </Button>
        </Card>
      </div>
    </>
  );
}
