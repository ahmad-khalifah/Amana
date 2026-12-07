import { Suspense, use } from "react";
import Link from "next/link";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { formattingLocale, type AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { DetailRow } from "@/components/settings/SettingsList";
import { PhoneForm } from "@/components/settings/SettingsForms";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/feedback";

/** Personal information and contact details (spec 4.9). Only the phone number can be changed here. */
export default function Personal({ params }: PageProps<"/[locale]/profile/personal">) {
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
  const viewer = await requireCompletedViewer();
  const [t, locale] = await Promise.all([getTranslations("settings"), getLocale() as Promise<AppLocale>]);
  const country = new Intl.DisplayNames([formattingLocale(locale)], { type: "region" }).of(viewer.country) ?? viewer.country;
  const changeEmail = `/support/new?category=account&topic=email`;
  return (
    <>
      <PageHeader title={t("personal.title")} back={{ href: "/profile", label: t("title") }} />
      <div className="flex max-w-xl flex-col gap-4 px-5 pb-10 md:px-8">
        <Card className="py-1">
          <dl className="divide-y divide-border">
            <DetailRow label={t("personal.name")}>{viewer.fullName ?? t("personal.notSet")}</DetailRow>
            <DetailRow label={t("personal.email")}>
              <bdi dir="ltr">{viewer.email}</bdi>
            </DetailRow>
            <DetailRow label={t("personal.phone")}>
              {viewer.phoneNumber ? <bdi dir="ltr" className="tabular">{viewer.phoneNumber}</bdi> : t("personal.notSet")}
            </DetailRow>
            <DetailRow label={t("personal.country")}>{country}</DetailRow>
          </dl>
        </Card>
        <p className="text-sm text-muted-foreground">
          {t("personal.lockedNote")}{" "}
          <Link href={changeEmail} className="font-semibold text-interactive underline">
            {t("personal.changeEmail")}
          </Link>
        </p>
        <Card>
          <h2 className="mb-4 text-lg font-semibold">{t("personal.phoneTitle")}</h2>
          <PhoneForm current={viewer.phoneNumber} />
        </Card>
      </div>
    </>
  );
}
