import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";

export interface SettingsLink {
  href: string;
  label: string;
  hint?: string;
  Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

/** A card of links to settings screens: icon, label, short hint and a direction-aware chevron. */
export function SettingsList({ items, label }: { items: SettingsLink[]; label: string }) {
  return (
    <Card className="py-1">
      <nav aria-label={label}>
        <ul className="divide-y divide-border">
          {items.map(({ href, label: text, hint, Icon }) => (
            <li key={href}>
              <Link href={href} className="flex min-h-14 items-center gap-3 py-3 hover:bg-surface-muted/60">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-muted text-primary">
                  <Icon aria-hidden className="size-5" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-base font-medium">{text}</span>
                  {hint ? <span className="text-sm text-muted-foreground">{hint}</span> : null}
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground rtl:-scale-x-100" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </Card>
  );
}

/** Label and value row for read-only details. */
export function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:justify-between sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-base sm:text-end">{children}</dd>
    </div>
  );
}
