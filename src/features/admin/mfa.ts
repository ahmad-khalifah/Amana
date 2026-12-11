"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStaffContext } from "@/lib/auth/require";

/**
 * Staff sign in with a second factor (an authenticator app, TOTP) before the admin area opens.
 * Only people who hold a staff role can start this; the database checks aal2 on every staff call.
 */
export interface MfaState {
  status: "idle" | "enrolling" | "error";
  error?: string;
  factorId?: string;
  qr?: string;
  secret?: string;
}

/** Where a verified code may send the person next. Anything else goes to the admin overview. */
const NEXT: Record<string, string> = { "reset-password": "/reset-password" };
export async function nextAfterMfa(next: string | null | undefined): Promise<string> {
  return (next && NEXT[next]) || "/admin";
}

async function hasVerifiedFactor() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.mfa.listFactors();
  return Boolean(data?.totp?.length);
}

/** Staff may enrol; anyone who already has a verified factor (for example during a password reset) may verify. */
async function requireStaffIdentity(purpose: "enrol" | "verify") {
  const { userId, roles } = await getStaffContext();
  if (!userId) redirect("/sign-in");
  if (roles.length) return;
  if (purpose === "verify" && (await hasVerifiedFactor())) return;
  redirect("/home");
}

export async function startEnrolment(): Promise<MfaState> {
  await requireStaffIdentity("enrol");
  const supabase = await createSupabaseServerClient();
  // Clear any half-finished set-up first, so a retry never leaves stray factors behind.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const f of factors?.all ?? []) {
    if (f.factor_type === "totp" && f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `JAKAH admin ${Date.now()}` });
  if (error || !data) return { status: "error", error: "admin.mfa.errors.enrol" };
  return { status: "enrolling", factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

const verifySchema = z.object({ factorId: z.uuid(), code: z.string().regex(/^\d{6}$/) });

export async function verifyCode(prev: MfaState, form: FormData): Promise<MfaState> {
  await requireStaffIdentity("verify");
  const parsed = verifySchema.safeParse({ factorId: form.get("factorId"), code: String(form.get("code") ?? "").replace(/\s/g, "") });
  if (!parsed.success) return { ...prev, status: prev.status === "enrolling" ? "enrolling" : "error", error: "admin.mfa.errors.format" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify(parsed.data);
  if (error) return { ...prev, status: prev.status === "enrolling" ? "enrolling" : "error", error: "admin.mfa.errors.wrong" };
  redirect(await nextAfterMfa(String(form.get("next") ?? "")));
}
