// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { historyHref, parseHistoryParams } from "@/features/wallet/filters";
import { estimateInBase } from "@/lib/money/convert";
import { TransactionRow } from "@/components/wallet/TransactionRow";
import type { TransactionView } from "@/features/wallet/queries";
import en from "@/translations/en/transactions.json";
import ar from "@/translations/ar/transactions.json";

afterEach(cleanup);

const ID = "3f0c8a8e-1b2c-4d5e-8f90-123456789abc";

describe("history filters", () => {
  it("accepts known currencies, types and well-formed cursors", () => {
    const p = parseHistoryParams({ currency: "SAR", type: "exchange", before: `2026-12-07T10:00:00.123456+00:00_${ID}` });
    expect(p).toEqual({ currency: "SAR", type: "exchange", before: { createdAt: "2026-12-07T10:00:00.123456+00:00", id: ID } });
  });

  it("drops anything unexpected instead of passing it to the database", () => {
    expect(parseHistoryParams({ currency: "USD", type: "drop table", before: "yesterday_1" })).toEqual({});
    expect(parseHistoryParams({ currency: ["NGN", "SAR"] })).toEqual({ currency: "NGN" });
  });

  it("round-trips through the URL", () => {
    const p = { currency: "NGN" as const, before: { createdAt: "2026-12-07T10:00:00+00:00", id: ID } };
    const href = historyHref(p);
    const query = Object.fromEntries(new URLSearchParams(href.split("?")[1]));
    expect(parseHistoryParams(query)).toEqual(p);
    expect(historyHref({})).toBe("/transactions");
  });
});

describe("estimateInBase", () => {
  it("converts riyal halalas to naira kobo at a demo rate, rounding down", () => {
    // 0.0025 SAR per NGN means ₦400 per riyal: SAR 10.00 is ₦4,000.00
    expect(estimateInBase(1000n, "NGN", "SAR", "0.0025")).toBe(400000n);
    expect(estimateInBase(1n, "NGN", "SAR", "0.003")).toBe(333n);
    expect(estimateInBase(0n, "NGN", "SAR", "0.0025")).toBe(0n);
  });
});

const exchange: TransactionView = {
  id: ID,
  reference: "AMN-TEST-0001",
  type: "exchange",
  status: "successful",
  descriptionKey: "transactions.description.exchange",
  descriptionParams: { from: "NGN", to: "SAR" },
  primaryAmountMinor: 10100000n,
  primaryCurrency: "NGN",
  movements: [
    { currency: "NGN", netMinor: -10100000n },
    { currency: "SAR", netMinor: 25000n },
  ],
  createdAt: "2026-12-07T10:00:00Z",
  completedAt: "2026-12-07T10:00:00Z",
};

function renderRow(locale: string, messages: Record<string, unknown>, currency?: "NGN" | "SAR") {
  return render(
    <NextIntlClientProvider locale={locale} messages={{ transactions: messages }} timeZone="Africa/Lagos">
      <ul>
        <TransactionRow tx={exchange} currency={currency} />
      </ul>
    </NextIntlClientProvider>,
  );
}

describe("TransactionRow", () => {
  it("describes the journal from its translation key and links to the detail page", () => {
    renderRow("en", en);
    expect(screen.getByText("Exchange NGN to SAR")).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe(`/transactions/${ID}`);
  });

  it("shows both legs of an exchange, signed", () => {
    const { container } = renderRow("en", en);
    const amounts = [...container.querySelectorAll("bdi")].map((b) => b.textContent);
    expect(amounts).toHaveLength(2);
    expect(amounts[0]).toMatch(/^[-−].*101,000\.00/);
    expect(amounts[1]).toMatch(/^\+.*250\.00/);
  });

  it("shows only the viewed wallet's leg inside a wallet", () => {
    const { container } = renderRow("en", en, "SAR");
    expect(container.querySelectorAll("bdi")).toHaveLength(1);
  });

  it("renders in Arabic with Latin digits", () => {
    const { container } = renderRow("ar", ar);
    expect(container.textContent).not.toMatch(/[٠-٩]/);
  });
});
