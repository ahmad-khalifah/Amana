import { describe, expect, it } from "vitest";
import { toLedgerError } from "@/services/ledger/errors";

describe("toLedgerError", () => {
  it("maps database business errors to typed codes", () => {
    expect(toLedgerError({ code: "P0001", message: "insufficient_funds" }).code).toBe("insufficient_funds");
    const e = toLedgerError({ code: "P0001", message: "limit_exceeded: daily" });
    expect(e.code).toBe("limit_exceeded");
    expect(e.detail).toBe("daily");
  });

  it("maps permission errors to forbidden", () => {
    expect(toLedgerError({ code: "42501", message: "permission denied for function post_demo_deposit" }).code).toBe("forbidden");
  });

  it("never passes unknown database text through", () => {
    const e = toLedgerError({ code: "23505", message: 'duplicate key value violates unique constraint "x"' });
    expect(e.code).toBe("unexpected");
    expect(e.detail).toBeUndefined();
  });
});
