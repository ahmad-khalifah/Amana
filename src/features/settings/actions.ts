"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { LOCALES } from "@/lib/i18n/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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
