import { Suspense, use } from "react";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getAccountRecord } from "@/features/settings/queries";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";

/** Terms and conditions (spec 4.9): what was accepted, and when. */
export default function Terms({ params }: PageProps<"/[locale]/profile/terms">) {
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
  const [t, tt, to, format, record] = await Promise.all([
    getTranslations("settings.terms"),
    getTranslations("settings"),
    getTranslations("onboarding.terms"),
    getFormatter(),
    getAccountRecord(),
  ]);
  return (
    <>
      <PageHeader title={t("title")} back={{ href: "/profile", label: tt("title") }} />
      <div className="flex max-w-xl flex-col gap-4 px-5 pb-10 md:px-8">
        <Card className="flex flex-col gap-3">
          <p className="text-base" data-testid="terms-accepted">
            {record?.termsVersion && record.termsAcceptedAt
              ? t("accepted", {
                  version: record.termsVersion,
                  date: format.dateTime(new Date(record.termsAcceptedAt), { dateStyle: "long" }),
                })
              : t("notAccepted")}
          </p>
          <ul className="flex list-disc flex-col gap-3 ps-5 text-base">
            <li>{to("point1")}</li>
            <li>{to("point2")}</li>
            <li>{to("point3")}</li>
          </ul>
        </Card>
        <p className="text-sm text-muted-foreground">{t("draftNote")}</p>
      </div>
    </>
  );
}
