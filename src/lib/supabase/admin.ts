import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";

/**
 * Service client with the SECRET key. Bypasses Row Level Security.
 * Use only in src/services for the server-only money functions, always passing a user id
 * taken from a verified session (requireUser), never from request input.
 */
export function createSupabaseServiceClient() {
  return createClient(publicEnv().NEXT_PUBLIC_SUPABASE_URL, serverEnv().SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
