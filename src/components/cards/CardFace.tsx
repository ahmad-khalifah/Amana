import { useTranslations } from "next-intl";
import { Snowflake } from "lucide-react";
import { LogoSymbol } from "@/components/brand/Logo";
import { cn } from "@/lib/utils";
import type { CardView } from "@/features/cards/types";

/**
 * The demo card. Shows only the four display digits, a placeholder where a real expiry date would
 * go, and "Demo card". No card-network name or logo: none has issued it.
 */
export function CardFace({ card, className }: { card: Pick<CardView, "type" | "status" | "last4">; className?: string }) {
  const t = useTranslations("cards");
  const frozen = card.status === "frozen";
  return (
    <div
      data-testid={`card-${card.type}`}
      data-status={card.status}
      className={cn(
        "relative flex aspect-[1.586] w-full max-w-sm flex-col justify-between overflow-hidden rounded-2xl bg-primary p-5 text-primary-foreground shadow-md",
        frozen && "saturate-50",
        className,
      )}
    >
      <LogoSymbol tone="reversed" className="absolute -bottom-12 -end-8 h-44 opacity-10" />
      <div className="flex items-start justify-between">
        <span className="text-lg font-semibold tracking-wide">AMANA</span>
        <span className="rounded-full border border-gold/70 px-2.5 py-0.5 text-xs font-semibold uppercase text-gold">{t("demoLabel")}</span>
      </div>
      {frozen ? (
        <span className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 items-center justify-center gap-2 text-base font-semibold">
          <Snowflake aria-hidden className="size-5" />
          {t("status.frozen")}
        </span>
      ) : null}
      <div className="flex flex-col gap-3">
        <p className="tabular text-xl tracking-[0.15em]">
          <span className="sr-only">{t("masked", { last4: card.last4 })}</span>
          <bdi dir="ltr" aria-hidden>
            •••• •••• •••• {card.last4}
          </bdi>
        </p>
        <div className="flex items-end justify-between text-sm">
          <span>{t(`types.${card.type}`)}</span>
          <span className="flex flex-col items-end">
            <span className="text-xs text-[#a9bdb3]">{t("expiry")}</span>
            <bdi dir="ltr" className="tabular" aria-label={t("expiryPlaceholder")}>
              ••/••
            </bdi>
          </span>
        </div>
      </div>
    </div>
  );
}
