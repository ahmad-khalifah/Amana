"use client";

import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Timer } from "lucide-react";
import { FormMessage, SubmitButton } from "@/components/forms/FormParts";
import { confirmExchange, requote, type ExchangeState } from "@/features/exchange/actions";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/**
 * Countdown and the two possible actions: confirm while the quote holds, or ask for a new one.
 * The countdown starts from the seconds the server measured, so the phone's clock doesn't matter.
 * The database still refuses an expired quote even if this timer is wrong.
 */
export function QuoteReview({ quoteId, secondsLeft, idempotencyKey }: { quoteId: string; secondsLeft: number; idempotencyKey: string }) {
  const t = useTranslations();
  const [left, setLeft] = useState(secondsLeft);
  const [confirmState, confirm] = useActionState<ExchangeState, FormData>(confirmExchange, { status: "idle" });
  const [requoteState, again] = useActionState<ExchangeState, FormData>(requote, { status: "idle" });

  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  const expired = left <= 0 || confirmState.error === "exchange.errors.expired";
  const error = requoteState.error ?? (confirmState.error !== "exchange.errors.expired" ? confirmState.error : undefined);

  return (
    <div className="flex flex-col gap-4">
      {error ? <FormMessage tone="error">{t(error)}</FormMessage> : null}
      {expired ? (
        <>
          <FormMessage tone="info">{t("exchange.review.expired")}</FormMessage>
          <form action={again}>
            <input type="hidden" name="quoteId" value={quoteId} />
            <SubmitButton variant="accent" block>
              {t("exchange.review.newQuote")}
            </SubmitButton>
          </form>
        </>
      ) : (
        <>
          <p className="flex items-center gap-2 self-start rounded-full bg-surface-muted px-3 py-1.5 text-sm font-semibold text-bronze" data-testid="countdown">
            <Timer aria-hidden className="size-4" />
            {/* Announce only at the start and at 10 seconds, not every tick. */}
            <span aria-live={left === secondsLeft || left === 10 ? "polite" : "off"}>
              {t("exchange.review.heldFor", { time: mmss(left) })}
            </span>
          </p>
          <form action={confirm}>
            <input type="hidden" name="quoteId" value={quoteId} />
            <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
            <SubmitButton variant="accent" block className="h-14 text-base">
              {t("exchange.review.confirm")}
            </SubmitButton>
          </form>
        </>
      )}
    </div>
  );
}
