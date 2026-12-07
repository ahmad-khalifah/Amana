import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const ALLOWED_TYPES: EmailOtpType[] = ["email", "signup", "recovery", "email_change"];

/**
 * Landing point for links in Amana emails (ADR-0011). Uses token_hash so a link works even when
 * opened on a different device from the one used to sign up. Destinations are fixed by link type;
 * there is no "next" parameter, so the link cannot be turned into an open redirect.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const to = (path: string) => NextResponse.redirect(new URL(path, url.origin));

  if (!tokenHash || !type || !ALLOWED_TYPES.includes(type)) return to("/sign-in?link=invalid");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) return to("/sign-in?link=expired");

  if (type === "recovery") return to("/reset-password");

  await supabase.rpc("onboarding_mark_email_verified");
  return to("/onboarding");
}
