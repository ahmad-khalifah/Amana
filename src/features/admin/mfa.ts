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

async function requireStaffIdentity() {
  const { userId, roles } = await getStaffContext();
  if (!userId) redirect("/sign-in");
  if (!roles.length) redirect("/home");
}

export async function startEnrolment(): Promise<MfaState> {
  await requireStaffIdentity();
  const supabase = await createSupabaseServerClient();
  // Clear any half-finished set-up first, so a retry never leaves stray factors behind.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const f of factors?.all ?? []) {
    if (f.factor_type === "totp" && f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Amana admin ${Date.now()}` });
  if (error || !data) return { status: "error", error: "admin.mfa.errors.enrol" };
  return { status: "enrolling", factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

const verifySchema = z.object({ factorId: z.uuid(), code: z.string().regex(/^\d{6}$/) });

export async function verifyCode(prev: MfaState, form: FormData): Promise<MfaState> {
  await requireStaffIdentity();
  const parsed = verifySchema.safeParse({ factorId: form.get("factorId"), code: String(form.get("code") ?? "").replace(/\s/g, "") });
  if (!parsed.success) return { ...prev, status: prev.status === "enrolling" ? "enrolling" : "error", error: "admin.mfa.errors.format" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify(parsed.data);
  if (error) return { ...prev, status: prev.status === "enrolling" ? "enrolling" : "error", error: "admin.mfa.errors.wrong" };
  redirect("/admin");
}
