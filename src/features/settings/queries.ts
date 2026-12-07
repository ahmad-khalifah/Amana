import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Customer settings, read as the signed-in person through RLS. */

export interface Preferences {
  notifyCardUpdates: boolean;
  notifySupportReplies: boolean;
  hideBalances: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  notifyCardUpdates: true,
  notifySupportReplies: true,
  hideBalances: false,
};

/** A missing row means the defaults (the row is created on the first change). */
export async function getPreferences(): Promise<Preferences> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("user_preferences")
    .select("notify_card_updates, notify_support_replies, hide_balances")
    .maybeSingle();
  if (error) throw new Error("preferences_unavailable");
  if (!data) return DEFAULT_PREFERENCES;
  return {
    notifyCardUpdates: data.notify_card_updates,
    notifySupportReplies: data.notify_support_replies,
    hideBalances: data.hide_balances,
  };
}

export interface AccountRecord {
  termsVersion: string | null;
  termsAcceptedAt: string | null;
  memberSince: string;
  lastSignInAt: string | null;
}

export async function getAccountRecord(): Promise<AccountRecord | null> {
  const supabase = await createSupabaseServerClient();
  const [{ data: profile }, { data: user }] = await Promise.all([
    supabase.from("profiles").select("terms_version, terms_accepted_at, created_at").maybeSingle(),
    supabase.auth.getUser(),
  ]);
  if (!profile) return null;
  return {
    termsVersion: profile.terms_version,
    termsAcceptedAt: profile.terms_accepted_at,
    memberSince: profile.created_at,
    lastSignInAt: user.user?.last_sign_in_at ?? null,
  };
}
