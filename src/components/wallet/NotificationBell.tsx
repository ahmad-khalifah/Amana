import Link from "next/link";
import { useTranslations } from "next-intl";
import { Bell } from "lucide-react";

export function NotificationBell({ unread }: { unread: number }) {
  const t = useTranslations("notifications");
  return (
    <Link
      href="/notifications"
      aria-label={t("bell", { count: unread })}
      className="relative inline-flex size-11 items-center justify-center rounded-full bg-surface text-foreground hover:bg-surface-muted"
    >
      <Bell aria-hidden className="size-5" />
      {unread > 0 ? (
        <span
          aria-hidden
          data-testid="unread-count"
          className="tabular absolute -end-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-accent-foreground"
        >
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
