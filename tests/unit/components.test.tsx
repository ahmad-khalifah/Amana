// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { MoneyAmount } from "@/components/brand/MoneyAmount";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import enTransactions from "@/translations/en/transactions.json";
import arTransactions from "@/translations/ar/transactions.json";

afterEach(cleanup);

function withLocale(locale: string, messages: Record<string, unknown>, ui: ReactNode) {
  return render(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Africa/Lagos">
      {ui}
    </NextIntlClientProvider>,
  );
}

describe("MoneyAmount", () => {
  it("isolates amounts as a left-to-right run with tabular figures", () => {
    const { container } = withLocale("ar", {}, <MoneyAmount minor={425000n} currency="SAR" />);
    const bdi = container.querySelector("bdi")!;
    expect(bdi.getAttribute("dir")).toBe("ltr");
    expect(bdi.className).toContain("tabular");
    expect(bdi.textContent).not.toMatch(/[٠-٩]/);
  });

  it("hides the figure when balances are hidden, and says so to screen readers", () => {
    const { container } = withLocale("en", { common: { balanceHidden: "Balance hidden" } }, <MoneyAmount minor={425000n} currency="SAR" masked />);
    expect(container.textContent).not.toMatch(/4,?250/);
    expect(screen.getByText("Balance hidden").className).toContain("sr-only");
  });

  it("accepts the string amounts the database returns", () => {
    withLocale("en", {}, <MoneyAmount minor="125050" currency="NGN" />);
    expect(screen.getByText("₦1,250.50")).toBeTruthy();
  });

  it("signs money in and out", () => {
    const { container } = withLocale(
      "en",
      {},
      <>
        <MoneyAmount minor={25000n} currency="SAR" signed />
        <MoneyAmount minor={-10100000n} currency="NGN" signed />
      </>,
    );
    const [inflow, outflow] = Array.from(container.querySelectorAll("bdi"));
    expect(inflow.textContent).toMatch(/^\+/);
    expect(inflow.className).toContain("text-success");
    expect(outflow.textContent).toMatch(/^-/);
  });
});

describe("StatusBadge", () => {
  it("shows a translated word, not colour alone", () => {
    withLocale("en", { transactions: enTransactions }, <StatusBadge status="reversed" />);
    expect(screen.getByText("Reversed")).toBeTruthy();
  });

  it("translates into Arabic", () => {
    withLocale("ar", { transactions: arTransactions }, <StatusBadge status="successful" />);
    expect(screen.getByText("ناجحة")).toBeTruthy();
  });
});

describe("Button", () => {
  it("defaults to type=button so it never submits a form by accident", () => {
    render(<Button>Go</Button>);
    expect(screen.getByRole("button").getAttribute("type")).toBe("button");
  });

  it("can render a link with button styling", () => {
    render(
      <Button asChild>
        <a href="https://example.test/wallet">Wallet</a>
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Wallet" });
    expect(link.className).toContain("rounded-full");
    expect(link.getAttribute("type")).toBeNull();
  });
});

describe("Field", () => {
  it("links the label, hint and error to the input for screen readers", () => {
    render(
      <Field id="amount" label="Amount" hint="Up to 5,000,000" error="Enter an amount">
        {(p) => <Input {...p} />}
      </Field>,
    );
    const input = screen.getByLabelText("Amount");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe("amount-hint amount-error");
    expect(screen.getByRole("alert").textContent).toBe("Enter an amount");
  });
});
