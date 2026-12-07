import { Logo } from "@/components/brand/Logo";
import { LanguageSwitcher } from "@/components/brand/LanguageSwitcher";

/** Signed-out and onboarding screens: one calm column, logo and language always in reach. */
export function AuthLayout({
  title,
  intro,
  eyebrow,
  children,
  footer,
}: {
  title: string;
  intro?: React.ReactNode;
  eyebrow?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-md items-center justify-between px-5 pt-6">
        <Logo />
        <LanguageSwitcher />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-8">
        <div className="flex flex-col gap-2">
          {eyebrow ? <p className="text-sm font-semibold text-bronze">{eyebrow}</p> : null}
          <h1 className="text-3xl font-semibold leading-tight">{title}</h1>
          {intro ? <div className="text-base text-muted-foreground">{intro}</div> : null}
        </div>
        {children}
        {footer ? <div className="text-center text-base text-muted-foreground">{footer}</div> : null}
      </main>
    </div>
  );
}

/** Same column with a loading placeholder, used as the Suspense fallback for session-dependent screens. */
export function AuthLayoutSkeleton() {
  return (
    <div aria-busy="true" className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-14">
      <div className="h-9 w-2/3 animate-pulse rounded-[var(--radius-control)] bg-surface-muted" />
      <div className="h-24 w-full animate-pulse rounded-[var(--radius-control)] bg-surface-muted" />
      <div className="h-12 w-full animate-pulse rounded-full bg-surface-muted" />
    </div>
  );
}
