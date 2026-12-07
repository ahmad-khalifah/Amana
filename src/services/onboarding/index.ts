import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";

/**
 * Last onboarding step, run with the service key: opens the demo wallets and adds the one-off
 * demo funding. The caller passes the user id from the verified session, never from request input.
 */
export async function completeOnboarding(userId: string): Promise<{ ok: boolean }> {
  const { error } = await createSupabaseServiceClient().rpc("complete_onboarding", { p_user_id: userId });
  return { ok: !error };
}
