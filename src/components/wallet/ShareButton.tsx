"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Shares a short text summary of a receipt with the phone's share sheet, or copies it where
 * sharing isn't available. It never shares a link: receipts are private to the signed-in customer.
 */
export function ShareButton({ text, label, copiedLabel, className }: { text: string; label: string; copiedLabel: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          if (typeof navigator.share === "function") {
            await navigator.share({ text });
            return;
          }
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // The person closed the share sheet, or the browser refused: nothing to do.
        }
      }}
      className={cn("inline-flex items-center justify-center gap-2", className)}
    >
      {copied ? <Check aria-hidden className="size-5" /> : <Share2 aria-hidden className="size-5" />}
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  );
}
