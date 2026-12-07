import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, BookText, CreditCard, Gauge, LifeBuoy, ReceiptText, ShieldCheck, Users, Wallet, Home } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { cn } from "@/lib/utils";
import type { StaffRole } from "@/lib/auth/require";

export type AdminNav = "overview" | "customers" | "transactions" | "wallets" | "cards" | "rates" | "support" | "audit" | "staff";

const NAV: { key: AdminNav; href: string; Icon: typeof Gauge; roles?: StaffRole[] }[] = [
  { key: "overview", href: "/admin", Icon: Gauge },
  { key: "customers", href: "/admin/customers", Icon: Users },
  { key: "transactions", href: "/admin/transactions", Icon: ReceiptText },
  { key: "wallets", href: "/admin/wallets", Icon: Wallet },
  { key: "cards", href: "/admin/cards", Icon: CreditCard },
  { key: "rates", href: "/admin/rates", Icon: ArrowLeftRight },
  { key: "support", href: "/admin/support", Icon: LifeBuoy },
  { key: "audit", href: "/admin/audit", Icon: BookText, roles: ["operations_admin", "super_admin"] },
  { key: "staff", href: "/admin/staff", Icon: ShieldCheck, roles: ["super_admin"] },
];

/**
 * Admin layout. Links a role cannot use are hidden for tidiness only: every page and every
 * database function checks the role again.
 */
export function AdminShell({ active, roles, title, children }: { active: AdminNav; roles: StaffRole[]; title: string; children: React.ReactNode }) {
  const t = useTranslations("admin");
  const items = NAV.filter((n) => !n.roles || n.roles.some((r) => roles.includes(r)));
  return (
    <div className="min-h-dvh bg-background">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-5 py-3 md:px-8">
        <div className="flex items-center gap-3">
          <Logo className="h-7" />
          <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">{t("badge")}</span>
          <span className="hidden text-sm text-muted-foreground sm:inline">{t("demoEnvironment")}</span>
        </div>
        <Link href="/home" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-interactive">
          <Home aria-hidden className="size-4" />
          {t("backToApp")}
        </Link>
      </header>
      <div className="md:flex">
        <nav aria-label={t("navLabel")} className="border-b border-border bg-surface md:min-h-[calc(100dvh-4rem)] md:w-60 md:shrink-0 md:border-b-0 md:border-e">
          <ul className="flex gap-1 overflow-x-auto px-3 py-2 md:flex-col md:px-3 md:py-4">
            {items.map(({ key, href, Icon }) => (
              <li key={key} className="shrink-0">
                <Link
                  href={href}
                  aria-current={active === key ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-[var(--radius-control)] px-3 text-sm font-medium",
                    active === key ? "bg-primary text-primary-foreground" : "hover:bg-surface-muted",
                  )}
                >
                  <Icon aria-hidden className="size-5" />
                  {t(`nav.${key}`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <main className="min-w-0 flex-1 px-5 py-6 md:px-8">
          <h1 className="mb-6 break-words text-2xl font-semibold">{title}</h1>
          {children}
        </main>
      </div>
    </div>
  );
}

export function AdminSkeleton() {
  return <div aria-busy="true" className="m-6 h-96 animate-pulse rounded-2xl bg-surface-muted" />;
}

/** A plain data table that scrolls sideways on phones. */
export function DataTable({ head, children, testId }: { head: React.ReactNode[]; children: React.ReactNode; testId?: string }) {
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface">
      <table className="w-full min-w-[40rem] text-start text-sm" data-testid={testId}>
        <thead className="bg-surface-muted text-muted-foreground">
          <tr>
            {head.map((h, i) => (
              <th key={i} scope="col" className="px-4 py-3 text-start font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <td className={cn("px-4 py-3 align-top", className)}>{children}</td>;
}

export function Stat({ label, value, tone, testId }: { label: string; value: React.ReactNode; tone?: "danger" | "success"; testId?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-[var(--radius-card)] border border-border bg-surface p-4" data-testid={testId}>
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={cn("tabular text-2xl font-semibold", tone === "danger" && "text-danger", tone === "success" && "text-success")}>{value}</span>
    </div>
  );
}
