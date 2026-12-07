"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { LOCALES } from "@/lib/i18n/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireCompletedViewer } from "@/features/onboarding/state";
import { toE164 } from "@/features/onboarding/phone";
import { fieldErrors, passwordSchema } from "@/features/auth/schemas";
import { toLedgerError } from "@/services/ledger/errors";

const languageSchema = z.enum(LOCALES);

/**
 * Saves the chosen language in the NEXT_LOCALE cookie and, when signed in, on the profile,
 * so it follows the person to other devices (spec 4.2, ADR-0006).
 */
export async function setLanguage(value: string): Promise<{ ok: boolean }> {
  const parsed = languageSchema.safeParse(value);
  if (!parsed.success) return { ok: false };

  const store = await cookies();
  store.set("NEXT_LOCALE", parsed.data, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (userId) {
      // RLS limits this to the caller's own row; column grants limit it to preferred_language.
      await supabase.from("profiles").update({ preferred_language: parsed.data }).eq("id", userId);
    }
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Profile settings (spec 4.9). Each change runs as the signed-in customer through a database
// function that checks it and writes the audit trail.
// ---------------------------------------------------------------------------

export interface SettingsState {
  status: "idle" | "error" | "saved";
  /** Field name to translation key (in "settings" unless it starts with "auth."). */
  errors?: Partial<Record<string, string>>;
  /** Translation key for a message above the form. */
  message?: string;
}

const flag = (form: FormData, name: string) => form.get(name) === "on";

export async function savePreferences(_prev: SettingsState, form: FormData): Promise<SettingsState> {
  await requireCompletedViewer();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_my_preferences", {
    p_notify_card_updates: flag(form, "notifyCardUpdates"),
    p_notify_support_replies: flag(form, "notifySupportReplies"),
    p_hide_balances: flag(form, "hideBalances"),
  });
  if (error) return { status: "error", message: "settings.errors.generic" };
  revalidatePath("/", "layout");
  return { status: "saved", message: "settings.saved" };
}

export async function changePhone(_prev: SettingsState, form: FormData): Promise<SettingsState> {
  await requireCompletedViewer();
  const raw = String(form.get("phone") ?? "").trim();
  if (!raw) return { status: "error", errors: { phone: "settings.errors.phoneRequired" } };
  const phone = toE164(raw, "NG");
  if (!phone) return { status: "error", errors: { phone: "settings.errors.phoneInvalid" } };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_my_phone", { p_phone_number: phone });
  if (error) {
    const code = toLedgerError(error).code;
    return code === "invalid_phone"
      ? { status: "error", errors: { phone: "settings.errors.phoneInvalid" } }
      : { status: "error", message: "settings.errors.generic" };
  }
  revalidatePath("/profile", "layout");
  return { status: "saved", message: "settings.personal.phoneSaved" };
}

const changePasswordSchema = z
  .object({ current: z.string().min(1, { error: "auth.errors.passwordRequired" }), password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], error: "errors.passwordsDiffer" });

/** Prefix auth schema keys so the form can translate everything from the root. */
const authKey = (key: string) => (key.startsWith("auth.") || key.startsWith("settings.") ? key : `auth.${key}`);

export async function changePassword(_prev: SettingsState, form: FormData): Promise<SettingsState> {
  const viewer = await requireCompletedViewer();
  const parsed = changePasswordSchema.safeParse({
    current: form.get("current") ?? "",
    password: form.get("password") ?? "",
    confirm: form.get("confirm") ?? "",
  });
  if (!parsed.success) {
    const errors = Object.fromEntries(Object.entries(fieldErrors(parsed.error)).map(([k, v]) => [k, authKey(v ?? "")]));
    return { status: "error", errors };
  }
  const supabase = await createSupabaseServerClient();
  // Confirm it is really the account holder before changing the password.
  const check = await supabase.auth.signInWithPassword({ email: viewer.email, password: parsed.data.current });
  if (check.error) {
    return check.error.code === "invalid_credentials"
      ? { status: "error", errors: { current: "settings.errors.currentWrong" } }
      : { status: "error", message: "auth.errors.tooManyAttempts" };
  }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error?.code === "insufficient_aal") redirect("/admin/mfa?next=reset-password");
  if (error?.code === "same_password") return { status: "error", errors: { password: "auth.errors.samePassword" } };
  if (error?.code === "weak_password") return { status: "error", errors: { password: "auth.errors.passwordWeak" } };
  if (error) return { status: "error", message: "settings.errors.generic" };
  await supabase.rpc("record_security_event", { p_event: "password_changed" });
  return { status: "saved", message: "settings.security.passwordChanged" };
}

/** Ends every session on every device, including this one. */
export async function signOutEverywhere(): Promise<void> {
  await requireCompletedViewer();
  const supabase = await createSupabaseServerClient();
  await supabase.rpc("record_security_event", { p_event: "signed_out_everywhere" });
  await supabase.auth.signOut({ scope: "global" });
  redirect("/sign-in");
}
