// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "@/translations/en/exchange.json";
import { displayRate } from "@/services/fx/quote";

// The forms post to server actions; the browser side only needs their shape here.
vi.mock("@/features/exchange/actions", () => ({
  requestQuote: vi.fn(async () => ({ status: "idle" })),
  requote: vi.fn(async () => ({ status: "idle" })),
  confirmExchange: vi.fn(async () => ({ status: "idle" })),
}));

const { ExchangeForm } = await import("@/components/exchange/ExchangeForm");
const { QuoteReview } = await import("@/components/exchange/QuoteReview");

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const wrap = (ui: React.ReactNode) =>
  render(
    <NextIntlClientProvider locale="en" messages={{ exchange: en }} timeZone="Africa/Lagos">
      {ui}
    </NextIntlClientProvider>,
  );

describe("displayRate", () => {
  it("drops trailing zeros without rounding", () => {
    expect(displayRate("0.002500000000")).toBe("0.0025");
    expect(displayRate("400.000000000000")).toBe("400");
    expect(displayRate("0.000000000001")).toBe("0.000000000001");
    expect(displayRate("12")).toBe("12");
  });
});

describe("pressKey", () => {
  it("builds a grouped amount with at most two decimals", async () => {
    const { pressKey } = await import("@/components/exchange/ExchangeForm");
    let a = "";
    for (const k of ["1", "0", "0", "0", "0", "0"]) a = pressKey(a, k);
    expect(a).toBe("100,000");
    for (const k of [".", "5", "0", "7"]) a = pressKey(a, k);
    expect(a).toBe("100,000.50");
    a = pressKey(a, "delete");
    expect(a).toBe("100,000.5");
    expect(pressKey("", ".")).toBe("0.");
    expect(pressKey("0", "7")).toBe("7");
  });
});

describe("ExchangeForm", () => {
  const props = { rate: "0.002500000000", feeFixedMinor: "50000", feePercentBps: 50, balanceMinor: "52500050" };

  it("previews the fee, total and riyal with the database's rounding", () => {
    wrap(<ExchangeForm {...props} />);
    fireEvent.change(screen.getByLabelText("Amount in naira"), { target: { value: "100,000" } });
    const estimate = screen.getByTestId("estimate").textContent!;
    expect(estimate).toContain("₦1,000.00"); // ₦500 fixed + 0.5%
    expect(estimate).toContain("₦101,000.00");
    expect(estimate).toContain("250.00");
  });

  it("warns and blocks when naira does not cover the exchange and its fee", () => {
    wrap(<ExchangeForm {...props} />);
    fireEvent.change(screen.getByLabelText("Amount in naira"), { target: { value: "525000" } });
    expect(screen.getByText("You don't have enough naira for this exchange and its fee.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Review exchange" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows dashes for an amount it cannot read", () => {
    wrap(<ExchangeForm {...props} />);
    fireEvent.change(screen.getByLabelText("Amount in naira"), { target: { value: "abc" } });
    // The riyal you get, the fee and the total all fall back to a dash.
    expect(screen.getAllByText("—")).toHaveLength(3);
  });
});

describe("QuoteReview", () => {
  it("counts down and then offers a new quote instead of confirmation", () => {
    vi.useFakeTimers();
    wrap(<QuoteReview quoteId="3f0c8a8e-1b2c-4d5e-8f90-123456789abc" secondsLeft={2} idempotencyKey="fx-test-key-1" />);
    expect(screen.getByText("Rate held for 0:02")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Confirm exchange" })).toBeTruthy();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText("Rate held for 0:01")).toBeTruthy();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole("button", { name: "Confirm exchange" })).toBeNull();
    expect(screen.getByRole("button", { name: "Get a new quote" })).toBeTruthy();
  });

  it("sends the quote id and the idempotency key with the confirmation", () => {
    const { container } = wrap(<QuoteReview quoteId="3f0c8a8e-1b2c-4d5e-8f90-123456789abc" secondsLeft={60} idempotencyKey="fx-test-key-1" />);
    const fields = Object.fromEntries([...container.querySelectorAll("input[type=hidden]")].map((i) => [i.getAttribute("name"), (i as HTMLInputElement).value]));
    expect(fields).toEqual({ quoteId: "3f0c8a8e-1b2c-4d5e-8f90-123456789abc", idempotencyKey: "fx-test-key-1" });
  });
});
