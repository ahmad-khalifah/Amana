// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { CardFace } from "@/components/cards/CardFace";
import { DeliveryTimeline } from "@/components/cards/DeliveryTimeline";
import { describeTransaction } from "@/components/wallet/TransactionRow";
import en from "@/translations/en/cards.json";
import ar from "@/translations/ar/cards.json";
import enTx from "@/translations/en/transactions.json";

afterEach(cleanup);

const wrap = (locale: string, messages: Record<string, unknown>, ui: React.ReactNode) =>
  render(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Africa/Lagos">
      {ui}
    </NextIntlClientProvider>,
  );

describe("CardFace", () => {
  it("shows only four display digits and no expiry date", () => {
    const { container } = wrap("en", { cards: en }, <CardFace card={{ type: "virtual", status: "active", last4: "4821" }} />);
    const digits = (container.textContent ?? "").replace(/[^0-9]/g, "");
    expect(digits).toBe("48214821"); // once visible, once for screen readers ("Card ending 4821")
    expect(container.textContent).not.toMatch(/\d{2}\/\d{2}/);
    expect(screen.getByText("Card ending 4821")).toBeTruthy();
  });

  it("names no card network and says it is a demo", () => {
    const { container } = wrap("en", { cards: en }, <CardFace card={{ type: "physical", status: "active", last4: "0007" }} />);
    expect(container.textContent).not.toMatch(/visa|mastercard|verve|mada/i);
    expect(container.textContent).toContain("Demo");
  });

  it("marks a frozen card", () => {
    wrap("en", { cards: en }, <CardFace card={{ type: "virtual", status: "frozen", last4: "1234" }} />);
    expect(screen.getByText("Frozen")).toBeTruthy();
  });

  it("keeps digits Latin in Arabic", () => {
    const { container } = wrap("ar", { cards: ar }, <CardFace card={{ type: "virtual", status: "active", last4: "1234" }} />);
    expect(container.textContent).not.toMatch(/[٠-٩]/);
    expect(container.querySelector("bdi")?.getAttribute("dir")).toBe("ltr");
  });
});

describe("DeliveryTimeline", () => {
  it("marks the current step for assistive technology", () => {
    const { container } = wrap(
      "en",
      { cards: en },
      <DeliveryTimeline status="dispatched" events={[{ type: "requested", at: "2026-12-07T10:00:00Z" }]} />,
    );
    const current = container.querySelector('[aria-current="step"]');
    expect(current?.textContent).toContain("On its way");
    expect(container.querySelectorAll("li")).toHaveLength(5);
  });
});

describe("card payment descriptions", () => {
  it("translates the stored merchant key", () => {
    const messages = { cards: en, transactions: enTx };
    // A minimal translator over the real message files.
    const t = Object.assign((key: string, values?: Record<string, string>) => {
      const path = key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], messages) as string;
      return Object.entries(values ?? {}).reduce((s, [k, v]) => s.replace(`{${k}}`, v), path);
    }, { has: (key: string) => key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], messages) !== undefined });
    expect(
      describeTransaction(t, { type: "card_payment", descriptionKey: "transactions.description.cardPayment", descriptionParams: { merchant: "hotel" } }),
    ).toBe("Card payment, Hotel, Makkah");
  });
});
