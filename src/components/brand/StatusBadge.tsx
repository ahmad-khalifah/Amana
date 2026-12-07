import { useTranslations } from "next-intl";
import { CircleCheck, CircleDashed, CircleX, Undo2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export type TransactionStatus = "pending" | "successful" | "failed" | "reversed";

const STYLE: Record<TransactionStatus, { tone: "neutral" | "success" | "warning" | "danger"; Icon: typeof CircleCheck }> = {
  pending: { tone: "warning", Icon: CircleDashed },
  successful: { tone: "success", Icon: CircleCheck },
  failed: { tone: "danger", Icon: CircleX },
  reversed: { tone: "neutral", Icon: Undo2 },
};

/** Status is never colour alone: each one has its own icon and translated word. */
export function StatusBadge({ status }: { status: TransactionStatus }) {
  const t = useTranslations("transactions.status");
  const { tone, Icon } = STYLE[status];
  return (
    <Badge tone={tone} data-status={status}>
      <Icon aria-hidden className={status === "reversed" ? "rtl:-scale-x-100" : undefined} />
      {t(status)}
    </Badge>
  );
}
