import { describe, expect, it } from "vitest";
import { formatMoney, MoneyError, parseAmount, toDecimalString } from "@/lib/money/money";

describe("parseAmount", () => {
  it("reads whole and decimal amounts into minor units", () => {
    expect(parseAmount("500000", "NGN")).toBe(50000000n);
    expect(parseAmount("1,250.50", "NGN")).toBe(125050n);
    expect(parseAmount("0.01", "SAR")).toBe(1n);
    expect(parseAmount("  38.5 ", "SAR")).toBe(3850n);
  });

  it("is exact where floating point is not (0.1 + 0.2)", () => {
    expect(parseAmount("0.10", "NGN") + parseAmount("0.20", "NGN")).toBe(parseAmount("0.30", "NGN"));
  });

  it("accepts Arabic-Indic digits and the Arabic decimal mark", () => {
    expect(parseAmount("٤٬٢٥٠٫٠٠", "SAR")).toBe(425000n);
    expect(parseAmount("۱۲۳", "SAR")).toBe(12300n);
  });

  it("handles amounts beyond JavaScript's safe integer range", () => {
    expect(parseAmount("123456789012345678.90", "NGN")).toBe(12345678901234567890n);
  });

  it.each([
    ["", "invalid_amount"],
    ["abc", "invalid_amount"],
    ["-5", "invalid_amount"],
    ["1e5", "invalid_amount"],
    ["1.2.3", "invalid_amount"],
    ["10.123", "too_many_decimals"],
    ["0", "not_positive"],
    ["0.00", "not_positive"],
  ])("rejects %j with %s", (input, code) => {
    expect(() => parseAmount(input, "NGN")).toThrowError(MoneyError);
    try {
      parseAmount(input, "NGN");
    } catch (e) {
      expect((e as MoneyError).code).toBe(code);
    }
  });
});

describe("toDecimalString", () => {
  it("renders exact decimals", () => {
    expect(toDecimalString(125050n, "NGN")).toBe("1250.50");
    expect(toDecimalString(5n, "SAR")).toBe("0.05");
    expect(toDecimalString(0n, "SAR")).toBe("0.00");
    expect(toDecimalString(-3850n, "SAR")).toBe("-38.50");
  });
});

describe("formatMoney", () => {
  it("formats naira and riyal for English", () => {
    expect(formatMoney(125050n, "NGN", "en")).toBe("₦1,250.50");
    expect(formatMoney(425000n, "SAR", "en")).toMatch(/4,250\.00/);
  });

  it("uses Latin digits for Arabic amounts", () => {
    const out = formatMoney(425000n, "SAR", "ar");
    expect(out).toMatch(/4,250\.00|4٬250٫00|4250/);
    expect(out).not.toMatch(/[٠-٩]/);
  });

  it("formats in every supported language without throwing", () => {
    for (const locale of ["en", "ha", "yo", "ig", "ar"] as const) {
      expect(formatMoney(100n, "NGN", locale)).toMatch(/1/);
    }
  });
});
