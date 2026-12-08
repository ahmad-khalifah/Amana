import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { DELIVERY_STEPS, type CardStatus } from "@/features/cards/types";

const EVENT_FOR: Partial<Record<CardStatus, string>> = {
  requested: "requested",
  in_production: "in_production",
  dispatched: "dispatched",
  delivered: "delivered",
  active: "activated",
};

/** Simulated delivery progress for a physical demo card: one bar per step, as an ordered list. */
export function DeliveryTimeline({ status, events }: { status: CardStatus; events: { type: string; at: string }[] }) {
  const t = useTranslations("cards.status");
  const format = useFormatter();
  const reached = status === "frozen" ? DELIVERY_STEPS.length - 1 : DELIVERY_STEPS.indexOf(status);
  const currentAt = events.find((e) => e.type === EVENT_FOR[DELIVERY_STEPS[reached]])?.at;
  return (
    <div className="flex flex-col gap-2">
      <ol className="grid grid-cols-5 gap-1.5" data-testid="delivery">
        {DELIVERY_STEPS.map((step, i) => {
          const done = i <= reached;
          return (
            <li key={step} className="flex min-w-0 flex-col gap-1.5" aria-current={i === reached ? "step" : undefined}>
              <span aria-hidden className={cn("h-1.5 rounded-full", done ? "bg-accent" : "bg-surface-muted")} />
              <span className={cn("text-[11px] leading-tight [overflow-wrap:anywhere]", i === reached ? "font-semibold text-foreground" : "text-muted-foreground")}>
                {t(step)}
              </span>
            </li>
          );
        })}
      </ol>
      {currentAt ? <p className="text-xs text-muted-foreground">{format.dateTime(new Date(currentAt), { dateStyle: "medium", timeStyle: "short" })}</p> : null}
    </div>
  );
}
