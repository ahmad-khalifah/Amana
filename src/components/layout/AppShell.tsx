import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronLeft, CreditCard, House, ReceiptText, UserRound, Wallet } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { LanguageSwitcher } from "@/components/brand/LanguageSwitcher";
import { cn } from "@/lib/utils";

export type NavKey = "home" | "wallet" | "cards" | "transactions" | "profile";

const NAV: { key: NavKey; href: string; Icon: typeof House }[] = [
  { key: "home", href: "/home", Icon: House },
  { key: "wallet", href: "/wallet", Icon: Wallet },
  { key: "cards", href: "/cards", Icon: CreditCard },
  { key: "transactions", href: "/transactions", Icon: ReceiptText },
  { key: "profile", href: "/profile", Icon: UserRound },
];

/**
 * Signed-in layout: bottom tab bar on phones, side rail from 768px.
 * The active tab carries the gold dot, the app's one "yours" accent.
 */
export function AppShell({ active, children }: { active: NavKey; children: React.ReactNode }) {
  const t = useTranslations("ui.nav");
  return (
    <div className="flex min-h-dvh flex-1 flex-col md:flex-row">
      <aside className="hidden w-64 shrink-0 flex-col gap-8 border-e border-border bg-surface px-5 py-6 md:flex">
        <Logo />
        <nav aria-label={t("label")}>
          <ul className="flex flex-col gap-1">
            {NAV.map(({ key, href, Icon }) => (
              <li key={key}>
                <Link
                  href={href}
                  aria-current={active === key ? "page" : undefined}
                  className={cn(
                    "flex h-11 items-center gap-3 rounded-full px-4 text-base font-medium text-muted-foreground hover:bg-surface-muted",
                    active === key && "bg-surface-muted text-foreground",
                  )}
                >
                  <Icon aria-hidden className="size-5" />
                  {t(key)}
                  {active === key ? <span aria-hidden className="ms-auto size-2 rounded-full bg-accent" /> : null}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <LanguageSwitcher className="mt-auto" />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">{children}</div>

      <nav
        aria-label={t("label")}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="grid grid-cols-5">
          {NAV.map(({ key, href, Icon }) => (
            <li key={key}>
              <Link
                href={href}
                aria-current={active === key ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground",
                  active === key && "text-foreground",
                )}
              >
                <Icon aria-hidden className="size-5" />
                <span className="max-w-full truncate px-1">{t(key)}</span>
                <span aria-hidden className={cn("size-1.5 rounded-full", active === key ? "bg-accent" : "bg-transparent")} />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

/** Page title row used at the top of every signed-in screen. */
export function PageHeader({
  title,
  action,
  back,
}: {
  title: string;
  action?: React.ReactNode;
  /** A link to the parent screen, shown above the title. */
  back?: { href: string; label: string };
}) {
  return (
    <header className="flex flex-col gap-1 px-5 pb-2 pt-6 md:px-8">
      {back ? (
        <Link href={back.href} className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-semibold text-interactive">
          <ChevronLeft aria-hidden className="size-4 rtl:-scale-x-100" />
          {back.label}
        </Link>
      ) : null}
      <div className="flex items-center justify-between gap-4">
        <h1 className="min-w-0 text-2xl font-semibold [overflow-wrap:anywhere]">{title}</h1>
        {action}
      </div>
    </header>
  );
}
