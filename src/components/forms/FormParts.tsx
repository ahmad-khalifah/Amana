"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

/** Submit button that disables itself while the server action runs (prevents double submits). */
export function SubmitButton({ children, disabled, ...props }: ButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" block {...props} disabled={pending || disabled} aria-busy={pending || undefined}>
      {pending ? <Loader2 aria-hidden className="animate-spin" /> : null}
      {children}
    </Button>
  );
}

/** Message above a form: an error (role=alert) or a confirmation (role=status). */
export function FormMessage({ tone, children }: { tone: "error" | "info"; children: React.ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={
        tone === "error"
          ? "rounded-[var(--radius-control)] bg-[#f6e4df] px-4 py-3 text-sm font-medium text-danger"
          : "rounded-[var(--radius-control)] bg-[#e3efe8] px-4 py-3 text-sm font-medium text-success"
      }
    >
      {children}
    </p>
  );
}
