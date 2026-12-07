import { useFormatter, useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { DELIVERY_STEPS, type CardStatus } from "@/features/cards/types";

const EVENT_FOR: Partial<Record<CardStatus, string>> = {
  requested: "requested",
  in_production: "in_production",
  dispatched: "dispatched",
  delivered: "delivered",
  active: "activated",
};

/** Simulated delivery progress for a physical demo card, as an ordered list. */
export function DeliveryTimeline({ status, events }: { status: CardStatus; events: { type: string; at: string }[] }) {
  const t = useTranslations("cards.status");
  const format = useFormatter();
  const reached = status === "frozen" ? DELIVERY_STEPS.length - 1 : DELIVERY_STEPS.indexOf(status);
  return (
    <ol className="flex flex-col" data-testid="delivery">
      {DELIVERY_STEPS.map((step, i) => {
        const done = i <= reached;
        const at = events.find((e) => e.type === EVENT_FOR[step])?.at;
        return (
          <li key={step} className="flex gap-3" aria-current={i === reached ? "step" : undefined}>
            <span className="flex flex-col items-center">
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-full border-2",
                  done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface",
                )}
              >
                {done ? <Check aria-hidden className="size-4" /> : null}
              </span>
              {i < DELIVERY_STEPS.length - 1 ? <span className={cn("w-0.5 flex-1", i < reached ? "bg-primary" : "bg-border")} /> : null}
            </span>
            <span className="flex flex-col pb-5">
              <span className={cn("text-base", done ? "font-semibold" : "text-muted-foreground")}>{t(step)}</span>
              {at && done ? (
                <span className="text-sm text-muted-foreground">{format.dateTime(new Date(at), { dateStyle: "medium", timeStyle: "short" })}</span>
              ) : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
