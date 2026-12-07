import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { TicketStatus } from "@/features/support/queries";

const TONE: Record<TicketStatus, "success" | "warning" | "neutral"> = {
  open: "neutral",
  in_progress: "neutral",
  waiting_on_customer: "warning",
  resolved: "success",
  closed: "neutral",
};

/** Ticket status as a word, not colour alone. */
export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const t = useTranslations("support.status");
  return <Badge tone={TONE[status]}>{t(status)}</Badge>;
}
