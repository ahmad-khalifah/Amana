import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { CardStatus } from "@/features/cards/types";

const TONE: Record<CardStatus, "neutral" | "success" | "warning" | "danger"> = {
  requested: "neutral",
  in_production: "neutral",
  dispatched: "warning",
  delivered: "warning",
  active: "success",
  frozen: "danger",
  cancelled: "neutral",
};

export function CardStatusBadge({ status }: { status: CardStatus }) {
  const t = useTranslations("cards.status");
  return (
    <Badge tone={TONE[status]} data-card-status={status}>
      {t(status)}
    </Badge>
  );
}
