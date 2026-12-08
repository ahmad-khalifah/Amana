import { useTranslations } from "next-intl";
import { Snowflake } from "lucide-react";
import { MoneyAmount } from "@/components/brand/MoneyAmount";
import { cn } from "@/lib/utils";
import type { CardView } from "@/features/cards/types";

/**
 * The demo card: emerald with gold rings, the Amana wordmark, "Demo" and the four display digits.
 * No card-network name or logo and no expiry date: no card has been issued.
 */
export function CardFace({
  card,
  holder,
  spendableMinor,
  masked = false,
  className,
}: {
  card: Pick<CardView, "type" | "status" | "last4">;
  /** The customer's name as it would be printed. */
  holder?: string | null;
  /** Riyal the card can spend, shown in the corner. */
  spendableMinor?: bigint;
  /** The "hide balances" privacy setting. */
  masked?: boolean;
  className?: string;
}) {
  const t = useTranslations("cards");
  const frozen = card.status === "frozen";
  return (
    <div
      data-testid={`card-${card.type}`}
      data-status={card.status}
      className={cn(
        "relative flex aspect-[1.586] w-full max-w-sm flex-col justify-between overflow-hidden rounded-[1.375rem] bg-primary p-5 text-primary-foreground ring-1 ring-oasis/60",
        frozen && "saturate-50",
        className,
      )}
    >
      <span aria-hidden className="absolute -end-16 -top-16 size-56 rounded-full border border-gold/40" />
      <span aria-hidden className="absolute -end-5 -top-5 size-36 rounded-full border border-gold/30" />
      <div className="relative flex items-center justify-between gap-3">
        <span className="font-display text-xl font-semibold tracking-wide text-gold">amana</span>
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#c9d6cf]">
          {t(`types.${card.type}`)} · {t("demoLabel")}
        </span>
      </div>
      {frozen ? (
        <span className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 items-center justify-center gap-2 text-base font-semibold">
          <Snowflake aria-hidden className="size-5" />
          {t("status.frozen")}
        </span>
      ) : (
        <span aria-hidden className="relative h-8 w-11 rounded-md bg-gold/90" />
      )}
      <div className="relative flex items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          {holder ? <span className="truncate text-[11px] uppercase tracking-[0.08em] text-[#c9d6cf]">{holder}</span> : null}
          <p className="tabular font-display text-xl tracking-[0.12em]">
            <span className="sr-only">{t("masked", { last4: card.last4 })}</span>
            <bdi dir="ltr" aria-hidden>
              •••• {card.last4}
            </bdi>
          </p>
        </div>
        {spendableMinor !== undefined ? (
          <span className="flex shrink-0 flex-col items-end text-[11px] text-[#c9d6cf]">
            {t("spends")}
            <MoneyAmount minor={spendableMinor} currency="SAR" masked={masked} className="text-sm font-semibold text-primary-foreground" />
          </span>
        ) : null}
      </div>
    </div>
  );
}
