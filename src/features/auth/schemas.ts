import { z } from "zod";
import { LOCALES } from "@/lib/i18n/config";

/**
 * Form schemas shared by the browser (instant feedback) and the server (the real check).
 * Error messages are translation keys in the "auth" namespace, never English text.
 */

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email({ error: "errors.emailInvalid" }));

/** Mirrors supabase/config.jsonc: 10+ characters with upper case, lower case and a digit. */
export const passwordSchema = z
  .string()
  .min(10, { error: "errors.passwordTooShort" })
  .max(72, { error: "errors.passwordTooLong" })
  .regex(/[a-z]/, { error: "errors.passwordNeedsLower" })
  .regex(/[A-Z]/, { error: "errors.passwordNeedsUpper" })
  .regex(/[0-9]/, { error: "errors.passwordNeedsDigit" });

export const signUpSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  language: z.enum(LOCALES).default("en"),
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: "errors.passwordRequired" }),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], error: "errors.passwordsDiffer" });

export type FieldErrors = Partial<Record<string, string>>;

/** First error per field, as translation keys. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}
