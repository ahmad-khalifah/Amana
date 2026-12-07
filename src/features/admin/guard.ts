import "server-only";
import { notFound, redirect } from "next/navigation";
import { AuthorizationError, requireRole, STAFF_ROLES, type StaffRole } from "@/lib/auth/require";

/**
 * For admin pages: signed-out visitors go to sign-in, staff without MFA go to the MFA step,
 * and anyone without a permitted role gets a plain 404 (the admin area is not advertised).
 */
export async function requireStaffPage(allowed: readonly StaffRole[] = STAFF_ROLES) {
  try {
    return await requireRole(allowed);
  } catch (e) {
    if (!(e instanceof AuthorizationError)) throw e;
    if (e.code === "unauthenticated") redirect("/sign-in");
    if (e.code === "mfa_required") redirect("/admin/mfa");
    notFound();
  }
}

/** For admin server actions: the same rules, as an error the form can show. */
export async function requireStaffAction(allowed: readonly StaffRole[] = STAFF_ROLES) {
  return requireRole(allowed);
}
