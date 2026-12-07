"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { requireOnboardingStep } from "./state";
import { DIAL_CODES, toE164, type DialCountry } from "./phone";
import type { FieldErrors } from "@/features/auth/schemas";

export interface StepState {
  status: "idle" | "error";
  errors?: FieldErrors;
  message?: string;
}

const personalSchema = z.object({
  fullName: z.string().trim().min(2, { error: "errors.nameRequired" }).max(200, { error: "errors.nameTooLong" }),
  dialCountry: z.enum(Object.keys(DIAL_CODES) as [DialCountry, ...DialCountry[]]),
  phone: z.string().trim().min(1, { error: "errors.phoneRequired" }),
  country: z.string().regex(/^[A-Z]{2}$/, { error: "errors.countryRequired" }),
});

/** Database business errors -> translation keys in the "onboarding" namespace. */
function stepMessage(message: string | undefined): string {
  const code = (message ?? "").split(":")[0];
  if (code === "invalid_phone_number") return "errors.phoneInvalid";
  if (code === "invalid_full_name") return "errors.nameRequired";
  if (code === "terms_version_mismatch") return "errors.termsChanged";
  if (code === "onboarding_out_of_order") return "errors.outOfOrder";
  return "errors.generic";
}

export async function savePersonalInfo(_prev: StepState, form: FormData): Promise<StepState> {
  await requireOnboardingStep(["email_verified", "personal_info_completed"]);
  const parsed = personalSchema.safeParse({
    fullName: form.get("fullName"),
    dialCountry: form.get("dialCountry"),
    phone: form.get("phone"),
    country: form.get("country"),
  });
  if (!parsed.success) {
    const errors: FieldErrors = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { status: "error", errors };
  }
  const phone = toE164(parsed.data.phone, parsed.data.dialCountry);
  if (!phone) return { status: "error", errors: { phone: "errors.phoneInvalid" } };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("onboarding_save_personal_info", {
    p_full_name: parsed.data.fullName,
    p_phone_number: phone,
    p_country: parsed.data.country,
  });
  if (error) return { status: "error", message: stepMessage(error.message) };
  redirect("/onboarding/identity");
}

export async function runSimulatedIdentityCheck(): Promise<StepState> {
  await requireOnboardingStep(["personal_info_completed", "identity_submitted", "identity_simulated"]);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("onboarding_submit_identity");
  if (error) return { status: "error", message: stepMessage(error.message) };
  redirect("/onboarding/terms");
}

export async function acceptTerms(_prev: StepState, form: FormData): Promise<StepState> {
  const viewer = await requireOnboardingStep(["identity_simulated", "terms_accepted"]);
  if (form.get("agree") !== "on") return { status: "error", errors: { agree: "errors.mustAgree" } };
  const version = String(form.get("version") ?? "");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("onboarding_accept_terms", { p_version: version });
  if (error) return { status: "error", message: stepMessage(error.message) };

  // Server-only step: opens the demo wallets and adds the one-off demo funding.
  const { error: completeError } = await createSupabaseServiceClient().rpc("complete_onboarding", {
    p_user_id: viewer.userId,
  });
  if (completeError) return { status: "error", message: "errors.generic" };
  redirect("/onboarding/done");
}
