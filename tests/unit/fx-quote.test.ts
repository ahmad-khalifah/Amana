import { describe, expect, it } from "vitest";
import { computeQuote, parseRate, QuoteError, quoteUnitInBaseMinor } from "@/services/fx/quote";

describe("parseRate", () => {
  it("scales a decimal rate by 10^12", () => {
    expect(parseRate("0.0025")).toBe(2_500_000_000n);
    expect(parseRate("1")).toBe(1_000_000_000_000n);
    expect(parseRate("0.000000000001")).toBe(1n);
  });

  it.each(["0", "-1", "abc", "0.0000000000001", "1e-3", ""])("rejects %j", (rate) => {
    expect(() => parseRate(rate)).toThrowError(QuoteError);
  });
});

describe("computeQuote", () => {
  // Same example as supabase/tests/database/02_ledger.test.sql, so app and database agree.
  it("matches the database: NGN 100,000.00 at 0.0025, fee NGN 500.00 + 0.50%", () => {
    expect(
      computeQuote({ base: "NGN", quote: "SAR", sourceMinor: 10_000_000n, rate: "0.0025", feeFixedMinor: 50_000n, feePercentBps: 50 }),
    ).toEqual({ feeMinor: 100_000n, totalDebitMinor: 10_100_000n, destinationMinor: 25_000n });
  });

  it("always rounds the destination down to the minor unit", () => {
    // 1,000 kobo x 0.0025 = 2.5 halala -> 2; 1,399 kobo -> 3.4975 -> 3
    expect(computeQuote({ base: "NGN", quote: "SAR", sourceMinor: 1_000n, rate: "0.0025", feeFixedMinor: 0n, feePercentBps: 0 }).destinationMinor).toBe(2n);
    expect(computeQuote({ base: "NGN", quote: "SAR", sourceMinor: 1_399n, rate: "0.0025", feeFixedMinor: 0n, feePercentBps: 0 }).destinationMinor).toBe(3n);
  });

  it("rounds the percentage fee down", () => {
    // 0.01% of 199,000 kobo = 19.9 kobo -> 19
    expect(computeQuote({ base: "NGN", quote: "SAR", sourceMinor: 199_000n, rate: "0.0025", feeFixedMinor: 0n, feePercentBps: 1 }).feeMinor).toBe(19n);
  });

  it("refuses amounts that convert to nothing", () => {
    expect(() => computeQuote({ base: "NGN", quote: "SAR", sourceMinor: 300n, rate: "0.0025", feeFixedMinor: 0n, feePercentBps: 0 })).toThrowError(/amount_too_small/);
  });

  it.each([
    [{ sourceMinor: 0n }, "invalid_amount"],
    [{ sourceMinor: -5n }, "invalid_amount"],
    [{ feeFixedMinor: -1n }, "invalid_fee"],
    [{ feePercentBps: 10001 }, "invalid_fee"],
    [{ feePercentBps: 0.5 }, "invalid_fee"],
  ])("rejects invalid input %o", (override, code) => {
    const input = { base: "NGN" as const, quote: "SAR" as const, sourceMinor: 10_000n, rate: "0.0025", feeFixedMinor: 0n, feePercentBps: 0, ...override };
    expect(() => computeQuote(input)).toThrowError(code);
  });

  it("keeps full precision on very large amounts", () => {
    const { destinationMinor } = computeQuote({ base: "NGN", quote: "SAR", sourceMinor: 9_007_199_254_740_993n, rate: "0.0025", feeFixedMinor: 0n, feePercentBps: 0 });
    expect(destinationMinor).toBe(22_517_998_136_852n);
  });
});

describe("quoteUnitInBaseMinor", () => {
  it("turns riyal per naira into naira per riyal, in kobo", () => {
    expect(quoteUnitInBaseMinor("0.0025", "NGN")).toBe(40000n);
    expect(quoteUnitInBaseMinor("0.0024", "NGN")).toBe(41667n); // 416.666… rounds half up
    expect(quoteUnitInBaseMinor("0.003", "NGN")).toBe(33333n);
  });
  it("rejects a rate that is not positive", () => {
    expect(() => quoteUnitInBaseMinor("0", "NGN")).toThrow();
  });
});
