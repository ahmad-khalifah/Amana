"use client";

import { Toaster as Sonner } from "sonner";

/** Transient confirmations ("Saved"). Errors that need action use ErrorState or a Field error instead. */
export function Toaster({ dir }: { dir: "ltr" | "rtl" }) {
  return (
    <Sonner
      dir={dir}
      position="top-center"
      toastOptions={{
        classNames: {
          toast: "rounded-[var(--radius-card)]! border-border! bg-surface! text-foreground! font-sans!",
        },
      }}
    />
  );
}
