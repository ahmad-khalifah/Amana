import { Suspense, use } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getPreferences } from "@/features/settings/queries";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { PreferencesForm, Toggle } from "@/components/settings/SettingsForms";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";

/** Notification preferences (spec 4.9). Money and security notices cannot be switched off. */
export default function NotificationSettings({ params }: PageProps<"/[locale]/profile/notifications">) {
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
  const [t, prefs] = await Promise.all([getTranslations("settings.notifications"), getPreferences()]);
  const tt = await getTranslations("settings");
  return (
    <>
      <PageHeader title={t("title")} back={{ href: "/profile", label: tt("title") }} />
      <div className="flex max-w-xl flex-col gap-4 px-5 pb-10 md:px-8">
        <p className="text-base text-muted-foreground">{t("intro")}</p>
        <Card>
          <PreferencesForm prefs={prefs} show={["notifyCardUpdates", "notifySupportReplies"]}>
            <Toggle name="hideBalances" label={t("transactions.label")} hint={t("transactions.hint")} locked lockedLabel={t("alwaysOn")} />
            <Toggle name="hideBalances" label={t("security.label")} hint={t("security.hint")} locked lockedLabel={t("alwaysOn")} />
            <Toggle name="notifyCardUpdates" label={t("cards.label")} hint={t("cards.hint")} defaultChecked={prefs.notifyCardUpdates} />
            <Toggle name="notifySupportReplies" label={t("support.label")} hint={t("support.hint")} defaultChecked={prefs.notifySupportReplies} />
          </PreferencesForm>
        </Card>
        <p className="text-sm text-muted-foreground">{t("channelNote")}</p>
      </div>
    </>
  );
}
