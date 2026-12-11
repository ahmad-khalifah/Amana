import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { TicketCategory } from "./categories";

export type { TicketCategory } from "./categories";

/** The customer's own support tickets, read through RLS. */
export type TicketStatus = "open" | "in_progress" | "waiting_on_customer" | "resolved" | "closed";

export interface TicketSummary {
  id: string;
  category: TicketCategory;
  subject: string;
  status: TicketStatus;
  updatedAt: string;
}

export interface TicketMessage {
  id: number;
  body: string;
  fromSupport: boolean;
  createdAt: string;
}

export interface TicketDetail extends TicketSummary {
  description: string;
  relatedTransactionId: string | null;
  createdAt: string;
  messages: TicketMessage[];
}

export async function listMyTickets(): Promise<TicketSummary[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("support_tickets")
    .select("id, category, subject, status, updated_at")
    .order("updated_at", { ascending: false })
    .limit(50);
  if (error) throw new Error("tickets_unavailable");
  return data.map((r) => ({
    id: r.id,
    category: r.category as TicketCategory,
    subject: r.subject,
    status: r.status as TicketStatus,
    updatedAt: r.updated_at,
  }));
}

export async function getMyTicket(id: string): Promise<TicketDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createSupabaseServerClient();
  const [ticket, messages] = await Promise.all([
    supabase
      .from("support_tickets")
      .select("id, category, subject, description, status, related_transaction_id, created_at, updated_at")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("support_ticket_messages").select("id, body, is_staff, created_at").eq("ticket_id", id).order("created_at"),
  ]);
  if (ticket.error || messages.error) throw new Error("ticket_unavailable");
  const t = ticket.data;
  if (!t) return null;
  return {
    id: t.id,
    category: t.category as TicketCategory,
    subject: t.subject,
    description: t.description,
    status: t.status as TicketStatus,
    relatedTransactionId: t.related_transaction_id,
    createdAt: t.created_at,
    updatedAt: t.updated_at,
    // Staff names are not shown to customers; replies come from "JAKAH support".
    messages: messages.data.map((m) => ({ id: m.id, body: m.body, fromSupport: m.is_staff, createdAt: m.created_at })),
  };
}
