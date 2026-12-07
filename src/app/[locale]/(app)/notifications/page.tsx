import { Suspense, use } from "react";
import Link from "next/link";
import { getFormatter, getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Bell } from "lucide-react";
import type { AppLocale } from "@/lib/i18n/config";
import { formatMoney } from "@/lib/money/money";
import { isCurrencyCode } from "@/lib/money/currencies";
import { cn } from "@/lib/utils";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { listNotifications } from "@/features/notifications/queries";
import { markAllNotificationsRead } from "@/features/notifications/actions";
import { AppShell, PageHeader } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { SubmitButton } from "@/components/forms/FormParts";

export default function NotificationsPage({ params }: PageProps<"/[locale]/notifications">) {
  setRequestLocale(use(params).locale as AppLocale);
  return (
    <AppShell active="home">
      <Suspense fallback={<Skeleton className="mx-5 mt-6 h-96" />}>
        <Content />
      </Suspense>
    </AppShell>
  );
}

async function Content() {
  await requireCompletedViewer();
  const [items, t, tAll, format, locale] = await Promise.all([
    listNotifications(),
    getTranslations("notifications"),
    getTranslations(),
    getFormatter(),
    getLocale() as Promise<AppLocale>,
  ]);
  const unread = items.some((n) => !n.readAt);

  // Values are formatted here, in the reader's language; the database stores keys and raw values only.
  const values = (p: Record<string, string>) => ({
    ...p,
    amount: isCurrencyCode(p.currency ?? "") && p.amount_minor ? formatMoney(BigInt(p.amount_minor), p.currency as "NGN", locale) : "",
  });

  // Where a notification leads: its transaction, card or support conversation.
  const href = (p: Record<string, string>) =>
    p.transaction_id ? `/transactions/${p.transaction_id}` : p.card_id ? `/cards/${p.card_id}` : p.ticket_id ? `/support/${p.ticket_id}` : null;

  return (
    <>
      <PageHeader
        title={t("title")}
        action={
          unread ? (
            <form action={markAllNotificationsRead}>
              <SubmitButton variant="ghost" size="sm">
                {t("markAllRead")}
              </SubmitButton>
            </form>
          ) : null
        }
      />
      <div className="flex max-w-2xl flex-col gap-4 px-5 pb-10 md:px-8">
        <Card className="py-1">
          {items.length ? (
            <ul className="divide-y divide-border">
              {items.map((n) => {
                const v = values(n.params);
                const title = tAll.has(n.titleKey) ? tAll(n.titleKey, v) : t("fallbackTitle");
                const body = tAll.has(n.messageKey) ? tAll(n.messageKey, v) : "";
                const inner = (
                  <>
                    <span
                      aria-hidden
                      className={cn("mt-2 size-2.5 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-accent")}
                    />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className={cn("text-base", n.readAt ? "font-medium" : "font-semibold")}>
                        {title}
                        {!n.readAt ? <span className="sr-only"> ({t("unread")})</span> : null}
                      </span>
                      {body ? <span className="text-sm text-muted-foreground">{body}</span> : null}
                      <span className="text-sm text-muted-foreground">
                        {format.relativeTime(new Date(n.createdAt), new Date())}
                      </span>
                    </span>
                  </>
                );
                return (
                  <li key={n.id}>
                    {href(n.params) ? (
                      <Link href={href(n.params)!} className="flex gap-3 py-3 hover:bg-surface-muted/60">
                        {inner}
                      </Link>
                    ) : (
                      <div className="flex gap-3 py-3">{inner}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={<Bell />} title={t("emptyTitle")} body={t("emptyBody")} />
          )}
        </Card>
      </div>
    </>
  );
}
