import type { CurrencyCode } from "@/lib/money/currencies";
import { cn } from "@/lib/utils";

const MARK: Record<string, { text: string; className: string }> = {
  NGN: { text: "₦", className: "bg-primary text-primary-foreground" },
  SAR: { text: "SR", className: "bg-accent text-accent-foreground text-[10px]" },
};

/** A currency pill: a round mark and the ISO code. The code is the accessible name. */
export function CurrencyChip({ currency, className }: { currency: CurrencyCode; className?: string }) {
  const mark = MARK[currency] ?? { text: currency.slice(0, 1), className: "bg-surface-muted text-foreground" };
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-2 rounded-full bg-surface-muted py-1.5 ps-1.5 pe-3 text-sm font-semibold", className)}>
      <span aria-hidden className={cn("flex size-7 items-center justify-center rounded-full font-display text-xs font-semibold", mark.className)}>
        {mark.text}
      </span>
      <bdi dir="ltr">{currency}</bdi>
    </span>
  );
}

/** The two-panel "you pay / you get" layout shared by the exchange and review screens. */
export function ExchangePanels({ pay, get }: { pay: React.ReactNode; get: React.ReactNode }) {
  return (
    <div className="relative flex flex-col gap-2">
      {pay}
      <span
        aria-hidden
        className="absolute start-1/2 top-1/2 z-10 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-background bg-accent text-accent-foreground rtl:translate-x-1/2"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 5v14" />
          <path d="m19 12-7 7-7-7" />
        </svg>
      </span>
      {get}
    </div>
  );
}

/** One panel: a small header row, then a currency chip and a large amount. */
export function ExchangePanel({ header, currency, children }: { header: React.ReactNode; currency: CurrencyCode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-[1.375rem] bg-surface px-4 py-4 ring-1 ring-border">
      <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">{header}</div>
      <div className="flex min-w-0 items-center gap-3">
        <CurrencyChip currency={currency} />
        <div className="min-w-0 flex-1 text-end">{children}</div>
      </div>
    </div>
  );
}
