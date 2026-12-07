import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type StaffRole = "support_agent" | "operations_admin" | "super_admin";
export const STAFF_ROLES: readonly StaffRole[] = ["support_agent", "operations_admin", "super_admin"];
export const OPERATIONS: readonly StaffRole[] = ["operations_admin", "super_admin"];
export const SUPER_ADMIN: readonly StaffRole[] = ["super_admin"];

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

/** The caller's staff roles and session assurance level, without enforcing anything. */
export async function getStaffContext(): Promise<{ userId: string | null; roles: StaffRole[]; aal: string | null }> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub ?? null;
  if (!userId) return { userId: null, roles: [], aal: null };
  const { data: roles } = await supabase.rpc("my_staff_roles");
  return { userId, roles: ((roles as string[] | null) ?? []) as StaffRole[], aal: (data?.claims?.aal as string | undefined) ?? null };
}

/**
 * Server-side role check for admin pages, actions and route handlers.
 * Roles are checked before MFA so that a customer is never told an admin area exists.
 * The database enforces the same rule again in RLS and in each staff function.
 */
export async function requireRole(allowed: readonly StaffRole[]): Promise<{ userId: string; roles: StaffRole[] }> {
  const { userId, roles, aal } = await getStaffContext();
  if (!userId) throw new AuthorizationError("unauthenticated");
  if (!roles.some((r) => allowed.includes(r))) throw new AuthorizationError("forbidden");
  if (aal !== "aal2") throw new AuthorizationError("mfa_required");
  return { userId, roles };
}
