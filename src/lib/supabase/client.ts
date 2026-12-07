"use client";
import { createBrowserClient } from "@supabase/ssr";

/** Browser client: publishable key only. Every read is filtered by Row Level Security. */
export function createSupabaseBrowserClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
