import { cn } from "@/lib/utils";

/** The Keep: arch + entrusted circle (see the logo pack). */
export function LogoSymbol({
  className,
  tone = "colour",
  title,
}: {
  className?: string;
  tone?: "colour" | "reversed";
  title?: string;
}) {
  const arch = tone === "reversed" ? "var(--color-ivory)" : "var(--color-emerald)";
  return (
    <svg
      viewBox="13 5 74 89"
      className={cn("h-8 w-auto", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path d="M20 94C20 52 33 12 50 12C67 12 80 52 80 94" fill="none" stroke={arch} strokeWidth="14" />
      <circle cx="50" cy="64" r="10" fill="var(--color-gold)" />
    </svg>
  );
}

/** Symbol + wordmark. The wordmark stays in Latin letters in every language. */
export function Logo({ className, tone = "colour" }: { className?: string; tone?: "colour" | "reversed" }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)} dir="ltr">
      <LogoSymbol tone={tone} className="h-7" />
      <span
        className={cn(
          "font-[family-name:var(--font-display)] text-lg font-medium tracking-[0.2em]",
          tone === "reversed" ? "text-ivory" : "text-emerald",
        )}
      >
        AMANA
      </span>
    </span>
  );
}
