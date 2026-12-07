import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn(() => { throw new Error("redirect"); }) }));

let claims: Record<string, unknown> | null = null;
let roles: string[] = [];
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { getClaims: async () => ({ data: claims ? { claims } : null, error: null }) },
    rpc: async () => ({ data: roles, error: null }),
  }),
}));

const { requireRole, AuthorizationError, OPERATIONS } = await import("@/lib/auth/require");

const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
    return "ok";
  } catch (e) {
    return e instanceof AuthorizationError ? e.code : String(e);
  }
};

describe("requireRole", () => {
  beforeEach(() => {
    claims = null;
    roles = [];
  });

  it("refuses a signed-out visitor", async () => {
    expect(await codeOf(requireRole(OPERATIONS))).toBe("unauthenticated");
  });

  it("refuses a customer as forbidden, never as 'needs MFA' (the admin area is not advertised)", async () => {
    claims = { sub: "u1", aal: "aal1" };
    expect(await codeOf(requireRole(OPERATIONS))).toBe("forbidden");
  });

  it("asks staff for MFA before anything else", async () => {
    claims = { sub: "u1", aal: "aal1" };
    roles = ["operations_admin"];
    expect(await codeOf(requireRole(OPERATIONS))).toBe("mfa_required");
  });

  it("refuses a role that is not allowed", async () => {
    claims = { sub: "u1", aal: "aal2" };
    roles = ["support_agent"];
    expect(await codeOf(requireRole(OPERATIONS))).toBe("forbidden");
  });

  it("lets an allowed role with MFA through", async () => {
    claims = { sub: "u1", aal: "aal2" };
    roles = ["operations_admin"];
    expect(await requireRole(OPERATIONS)).toEqual({ userId: "u1", roles: ["operations_admin"] });
  });
});
