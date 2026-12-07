import { describe, expect, it } from "vitest";
import { passwordSchema, resetPasswordSchema, signUpSchema, fieldErrors } from "@/features/auth/schemas";
import { toE164 } from "@/features/onboarding/phone";

describe("passwordSchema (mirrors supabase/config.jsonc)", () => {
  it.each([
    ["short1A", "errors.passwordTooShort"],
    ["alllowercase1", "errors.passwordNeedsUpper"],
    ["ALLUPPERCASE1", "errors.passwordNeedsLower"],
    ["NoDigitsHere", "errors.passwordNeedsDigit"],
  ])("rejects %j", (password, key) => {
    const result = passwordSchema.safeParse(password);
    expect(result.success).toBe(false);
    expect(result.error!.issues.map((i) => i.message)).toContain(key);
  });

  it("accepts a strong password", () => {
    expect(passwordSchema.safeParse("Kept1nTrust").success).toBe(true);
  });
});

describe("signUpSchema", () => {
  it("normalises the email and defaults the language", () => {
    const r = signUpSchema.parse({ email: "  Amina@Example.TEST ", password: "Kept1nTrust" });
    expect(r.email).toBe("amina@example.test");
    expect(r.language).toBe("en");
  });

  it("returns translation keys, not English text", () => {
    const r = signUpSchema.safeParse({ email: "nope", password: "x", language: "ar" });
    expect(fieldErrors(r.error!)).toEqual({ email: "errors.emailInvalid", password: "errors.passwordTooShort" });
  });

  it("rejects unsupported languages", () => {
    expect(signUpSchema.safeParse({ email: "a@b.co", password: "Kept1nTrust", language: "fr" }).success).toBe(false);
  });
});

describe("resetPasswordSchema", () => {
  it("requires both passwords to match", () => {
    const r = resetPasswordSchema.safeParse({ password: "Kept1nTrust", confirm: "Kept1nTrusT" });
    expect(fieldErrors(r.error!)).toEqual({ confirm: "errors.passwordsDiffer" });
  });
});

describe("toE164", () => {
  it.each([
    ["0801 234 5678", "NG", "+2348012345678"],
    ["8012345678", "NG", "+2348012345678"],
    ["+234 801 234 5678", "NG", "+2348012345678"],
    ["2348012345678", "NG", "+2348012345678"],
    ["00234 801 234 5678", "NG", "+2348012345678"],
    ["٠٨٠١٢٣٤٥٦٧٨", "NG", "+2348012345678"],
    ["050 123 4567", "SA", "+966501234567"],
    ["+966 50 123 4567", "NG", "+966501234567"],
  ] as const)("%j (%s) -> %s", (input, country, expected) => {
    expect(toE164(input, country)).toBe(expected);
  });

  it.each([["", "NG"], ["12", "NG"], ["phone", "NG"], ["+0123456789", "NG"]] as const)("rejects %j", (input, country) => {
    expect(toE164(input, country)).toBeNull();
  });
});
