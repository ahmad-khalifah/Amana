import { MoneyAmount } from "@/components/brand/MoneyAmount";
import { isCurrencyCode } from "@/lib/money/currencies";

/** Amounts from admin queries arrive as strings or numbers; anything unexpected shows as is. */
export function AdminMoney({ minor, currency, signed }: { minor: string | number | bigint; currency: string; signed?: boolean }) {
  if (!isCurrencyCode(currency)) return <span>{String(minor)}</span>;
  return <MoneyAmount minor={BigInt(String(minor))} currency={currency} signed={signed} />;
}
