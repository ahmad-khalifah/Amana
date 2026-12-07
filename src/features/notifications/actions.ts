"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireCompletedViewer } from "@/features/onboarding/state";

/** RLS limits this to the caller's rows; the column grant limits it to read_at. */
export async function markAllNotificationsRead(): Promise<void> {
  await requireCompletedViewer();
  const supabase = await createSupabaseServerClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  revalidatePath("/notifications");
}
