"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  fieldErrors,
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  type FieldErrors,
} from "./schemas";

export interface FormState {
  status: "idle" | "error" | "sent";
  errors?: FieldErrors;
  /** Translation key in the "auth" namespace for a message above the form. */
  message?: string;
  email?: string;
}

/** The site's public origin, for links in emails. Prefer the configured URL over request headers. */
async function siteOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Supabase Auth error codes we explain; anything else becomes a generic message. */
function authMessage(code: string | undefined): string {
  switch (code) {
    case "invalid_credentials":
      return "errors.invalidCredentials";
    case "email_not_confirmed":
      return "errors.emailNotConfirmed";
    case "weak_password":
      return "errors.passwordWeak";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "errors.tooManyAttempts";
    case "same_password":
      return "errors.samePassword";
    default:
      return "errors.generic";
  }
}

export async function signUp(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse({
    email: form.get("email"),
    password: form.get("password"),
    language: form.get("language") ?? undefined,
  });
  if (!parsed.success) return { status: "error", errors: fieldErrors(parsed.error) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${await siteOrigin()}/auth/confirm`,
      data: { preferred_language: parsed.data.language },
    },
  });
  if (error) {
    // Do not reveal whether an address is already registered: Supabase returns success for those too.
    return { status: "error", message: authMessage(error.code) };
  }
  return { status: "sent", email: parsed.data.email };
}

export async function resendConfirmation(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = forgotPasswordSchema.safeParse({ email: form.get("email") });
  if (!parsed.success) return { status: "error", errors: fieldErrors(parsed.error) };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: { emailRedirectTo: `${await siteOrigin()}/auth/confirm` },
  });
  if (error) return { status: "error", message: authMessage(error.code), email: parsed.data.email };
  return { status: "sent", email: parsed.data.email, message: "verify.resent" };
}

export async function signIn(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { status: "error", errors: fieldErrors(parsed.error) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { status: "error", message: authMessage(error.code), email: parsed.data.email };
  redirect("/onboarding");
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/sign-in");
}

export async function requestPasswordReset(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = forgotPasswordSchema.safeParse({ email: form.get("email") });
  if (!parsed.success) return { status: "error", errors: fieldErrors(parsed.error) };
  const supabase = await createSupabaseServerClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo: `${await siteOrigin()}/auth/confirm` });
  // Same answer whether or not the address exists.
  return { status: "sent", email: parsed.data.email };
}

export async function updatePassword(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse({ password: form.get("password"), confirm: form.get("confirm") });
  if (!parsed.success) return { status: "error", errors: fieldErrors(parsed.error) };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error?.code === "insufficient_aal") redirect("/admin/mfa?next=reset-password");
  if (error) return { status: "error", message: authMessage(error.code) };
  redirect("/onboarding");
}
