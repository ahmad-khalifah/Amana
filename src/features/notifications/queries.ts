import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface NotificationView {
  id: string;
  titleKey: string;
  messageKey: string;
  params: Record<string, string>;
  readAt: string | null;
  createdAt: string;
}

export async function getUnreadCount(): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  return count ?? 0;
}

export async function listNotifications(limit = 50): Promise<NotificationView[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, title_key, message_key, params, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error("notifications_unavailable");
  return (data ?? []).map((n) => ({
    id: n.id,
    titleKey: n.title_key,
    messageKey: n.message_key,
    params: Object.fromEntries(Object.entries((n.params as Record<string, unknown>) ?? {}).map(([k, v]) => [k, String(v)])),
    readAt: n.read_at,
    createdAt: n.created_at,
  }));
}
