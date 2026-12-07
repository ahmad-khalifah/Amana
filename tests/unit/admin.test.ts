import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));

const { cleanSearch, isUuid } = await import("@/features/admin/queries");

describe("admin search input", () => {
  it("keeps letters, digits, email characters and spaces", () => {
    expect(cleanSearch("amina.bello+test@example.ng")).toBe("amina.bello+test@example.ng");
    expect(cleanSearch("Ọlá Adébáyọ̀")).toBe("Ọlá Adébáyọ̀".normalize("NFC")); // Yoruba tone marks survive
    expect(cleanSearch("عائشة")).toBe("عائشة");
  });

  it("strips characters that could change a PostgREST filter", () => {
    expect(cleanSearch("a,b)or(email.ilike.*")).toBe("aboremail.ilike."); // no commas or brackets: the filter cannot be extended
    expect(cleanSearch("%_*'\"\\")).toBe("_");
    expect(cleanSearch(undefined)).toBe("");
  });

  it("caps the length", () => {
    expect(cleanSearch("x".repeat(500))).toHaveLength(80);
  });
});

describe("isUuid", () => {
  it("accepts only UUIDs", () => {
    expect(isUuid("3f0c8a8e-1b2c-4d5e-8f90-123456789abc")).toBe(true);
    expect(isUuid("3f0c8a8e")).toBe(false);
    expect(isUuid("../admin")).toBe(false);
    expect(isUuid(42)).toBe(false);
  });
});
