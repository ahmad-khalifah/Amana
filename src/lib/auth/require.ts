import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type StaffRole = "support_agent" | "operations_admin" | "super_admin";

export class AuthorizationError extends Error {
  constructor(public readonly code: "unauthenticated" | "forbidden" | "mfa_required") {
    super(code);
    this.name = "AuthorizationError";
  }
}

/** The verified user id for this request, or a redirect to sign-in. */
export async function requireUser(): Promise<{ userId: string }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) redirect("/sign-in");
  return { userId };
}

/**
 * Server-side role check for admin pages, actions and route handlers.
 * The database enforces the same rule again in RLS and in each staff function.
 */
export async function requireRole(allowed: readonly StaffRole[]): Promise<{ userId: string; roles: StaffRole[] }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) throw new AuthorizationError("unauthenticated");
  if (data.claims.aal !== "aal2") throw new AuthorizationError("mfa_required");

  const { data: rows, error: rolesError } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  if (rolesError) throw new AuthorizationError("forbidden");
  const roles = (rows ?? []).map((r) => r.role as StaffRole);
  if (!roles.some((r) => allowed.includes(r))) throw new AuthorizationError("forbidden");
  return { userId, roles };
}
