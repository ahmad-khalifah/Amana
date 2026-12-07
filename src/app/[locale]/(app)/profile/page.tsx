import { Suspense, use } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Link from "next/link";
import { Bell, EyeOff, FileText, LifeBuoy, LockKeyhole, LogOut, ShieldCheck, UserRound } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { getStaffContext } from "@/lib/auth/require";
import { signOut } from "@/features/auth/actions";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { SettingsList } from "@/components/settings/SettingsList";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/feedback";
import { LanguageSwitcher } from "@/components/brand/LanguageSwitcher";

/** Profile and settings (spec 4.9): who you are, links to each settings screen, language and sign-out. */
export default function Profile({ params }: PageProps<"/[locale]/profile">) {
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
  const [t, ta, tAdmin, tl, { roles }] = await Promise.all([
    getTranslations("settings"),
    getTranslations("auth"),
    getTranslations("admin"),
    getTranslations("common.language"),
    getStaffContext(),
  ]);
  const items = [
    { href: "/profile/personal", label: t("personal.title"), hint: t("personal.hint"), Icon: UserRound },
    { href: "/profile/security", label: t("security.title"), hint: t("security.hint"), Icon: LockKeyhole },
    { href: "/profile/notifications", label: t("notifications.title"), hint: t("notifications.hint"), Icon: Bell },
    { href: "/profile/privacy", label: t("privacy.title"), hint: t("privacy.hint"), Icon: EyeOff },
    { href: "/profile/terms", label: t("terms.title"), hint: t("terms.hint"), Icon: FileText },
    { href: "/support", label: t("support.title"), hint: t("support.hint"), Icon: LifeBuoy },
  ];
  const initials = (viewer.fullName ?? viewer.email)
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <>
      <PageHeader title={t("title")} />
      <div className="flex max-w-xl flex-col gap-4 px-5 pb-10 md:px-8">
        <Card className="flex items-center gap-4">
          <span aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-semibold text-primary-foreground">
            {initials}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-lg font-semibold [overflow-wrap:anywhere]">{viewer.fullName ?? viewer.email}</span>
            <bdi dir="ltr" className="truncate text-sm text-muted-foreground">
              {viewer.email}
            </bdi>
          </span>
        </Card>

        <SettingsList items={items} label={t("title")} />

        <Card className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-base font-medium">{tl("label")}</span>
          <LanguageSwitcher />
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
