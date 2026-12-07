import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CardStatus, CardType, CardView } from "./types";
import { toTransactionViews } from "@/features/wallet/queries";

export async function listCards(): Promise<CardView[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("cards")
    .select("id, card_type, card_status, last4, created_at")
    .neq("card_status", "cancelled")
    .order("created_at", { ascending: true });
  if (error) throw new Error("cards_unavailable");
  return (data ?? []).map((c) => ({
    id: c.id,
    type: c.card_type as CardType,
    status: c.card_status as CardStatus,
    last4: c.last4 ?? "0000",
    createdAt: c.created_at,
  }));
}

export interface CardDetail extends CardView {
  /** City and country only: the street address is not shown back. */
  delivery: { city: string; country: string } | null;
  events: { type: string; at: string }[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getCard(id: string): Promise<CardDetail | null> {
  if (!UUID.test(id)) return null;
  const supabase = await createSupabaseServerClient();
  const [card, address, events] = await Promise.all([
    supabase.from("cards").select("id, card_type, card_status, last4, created_at").eq("id", id).maybeSingle(),
    supabase.from("card_delivery_addresses").select("city, country").eq("card_id", id).maybeSingle(),
    supabase.from("card_events").select("event_type, created_at").eq("card_id", id).order("created_at", { ascending: true }),
  ]);
  if (card.error) throw new Error("card_unavailable");
  if (!card.data) return null;
  return {
    id: card.data.id,
    type: card.data.card_type as CardType,
    status: card.data.card_status as CardStatus,
    last4: card.data.last4 ?? "0000",
    createdAt: card.data.created_at,
    delivery: address.data ? { city: address.data.city, country: address.data.country } : null,
    events: (events.data ?? []).map((e) => ({ type: e.event_type, at: e.created_at })),
  };
}

export async function listCardTransactions(cardId: string, limit = 20) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("list_my_card_transactions", { p_card_id: cardId, p_limit: limit });
  if (error) throw new Error("card_transactions_unavailable");
  return toTransactionViews(data);
}
