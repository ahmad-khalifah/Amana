import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type OnboardingStatus =
  | "started"
  | "email_verified"
  | "personal_info_completed"
  | "identity_submitted"
  | "identity_simulated"
  | "terms_accepted"
  | "completed";

export const STEP_FOR_STATUS: Record<OnboardingStatus, string> = {
  started: "/onboarding/verify-email",
  email_verified: "/onboarding/personal",
  personal_info_completed: "/onboarding/identity",
  identity_submitted: "/onboarding/identity",
  identity_simulated: "/onboarding/terms",
  terms_accepted: "/onboarding/terms",
  completed: "/home",
};

export interface Viewer {
  userId: string;
  email: string;
  status: OnboardingStatus;
  fullName: string | null;
  phoneNumber: string | null;
  country: string;
  preferredLanguage: string;
}

/** The signed-in person and their onboarding status, or null. Reads through RLS (own row only). */
export async function getViewer(): Promise<Viewer | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("email, onboarding_status, full_name, phone_number, country, preferred_language")
    .eq("id", userId)
    .single();
  if (!profile) return null;
  return {
    userId,
    email: profile.email,
    status: profile.onboarding_status as OnboardingStatus,
    fullName: profile.full_name,
    phoneNumber: profile.phone_number,
    country: profile.country,
    preferredLanguage: profile.preferred_language,
  };
}

/**
 * Guard for each onboarding screen: signed out goes to sign-in; anyone on a different step is sent
 * to the step their status allows. The database enforces the same order again.
 */
export async function requireOnboardingStep(allowed: OnboardingStatus[]): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in");
  if (!allowed.includes(viewer.status)) redirect(STEP_FOR_STATUS[viewer.status]);
  return viewer;
}

/** Guard for signed-in app screens: onboarding must be complete. */
export async function requireCompletedViewer(): Promise<Viewer> {
  return requireOnboardingStep(["completed"]);
}
