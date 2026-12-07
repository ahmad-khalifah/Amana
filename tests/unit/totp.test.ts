import { describe, expect, it } from "vitest";
import { totp } from "../e2e/helpers";

describe("test TOTP helper", () => {
  it("matches the RFC 6238 SHA-1 test vectors (last 6 digits)", async () => {
    // Secret "12345678901234567890" in base32.
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    expect(await totp(secret, 59_000)).toBe("287082");
    expect(await totp(secret, 1_111_111_109_000)).toBe("081804");
    expect(await totp(secret, 2_000_000_000_000)).toBe("279037");
  });
});
