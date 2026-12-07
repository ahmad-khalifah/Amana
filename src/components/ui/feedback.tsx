import * as React from "react";
import { cn } from "@/lib/utils";

/** Placeholder while data loads. Decorative: screen readers get the surrounding aria-busy. */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn("animate-pulse rounded-[var(--radius-control)] bg-surface-muted", className)} {...props} />;
}

interface StateProps {
  icon?: React.ReactNode;
  title: string;
  body?: string;
  action?: React.ReactNode;
  className?: string;
}

/** Nothing to show yet, with a next step. */
export function EmptyState({ icon, title, body, action, className }: StateProps) {
  return (
    <div className={cn("flex flex-col items-center gap-3 px-6 py-10 text-center", className)}>
      {icon ? <div className="text-muted-foreground [&_svg]:size-10">{icon}</div> : null}
      <p className="text-lg font-semibold">{title}</p>
      {body ? <p className="max-w-sm text-base text-muted-foreground">{body}</p> : null}
      {action}
    </div>
  );
}

/** Something failed. Shows a reference code customers can quote to support, never raw error text. */
export function ErrorState({ icon, title, body, action, className, reference }: StateProps & { reference?: React.ReactNode }) {
  return (
    <div role="alert" className={cn("flex flex-col items-center gap-3 px-6 py-10 text-center", className)}>
      {icon ? <div className="text-danger [&_svg]:size-10">{icon}</div> : null}
      <p className="text-lg font-semibold">{title}</p>
      {body ? <p className="max-w-sm text-base text-muted-foreground">{body}</p> : null}
      {reference ? <p className="text-sm text-muted-foreground">{reference}</p> : null}
      {action}
    </div>
  );
}
