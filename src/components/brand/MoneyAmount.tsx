import { useLocale } from "next-intl";
import { formatMoney } from "@/lib/money/money";
import type { CurrencyCode } from "@/lib/money/currencies";
import { isAppLocale, DEFAULT_LOCALE } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

interface MoneyAmountProps {
  /** Minor units as bigint, or as a string/number straight from the database. */
  minor: bigint | string | number;
  currency: CurrencyCode;
  /** Show + for money in and − for money out, coloured. */
  signed?: boolean;
  className?: string;
}

/**
 * Every amount in the app goes through this component:
 *  - exact formatting from integers (no floats),
 *  - tabular figures,
 *  - isolated as a left-to-right run, so "SAR 4,250.00" never scrambles inside Arabic text.
 */
export function MoneyAmount({ minor, currency, signed = false, className }: MoneyAmountProps) {
  const localeValue = useLocale();
  const locale = isAppLocale(localeValue) ? localeValue : DEFAULT_LOCALE;
  const value = typeof minor === "bigint" ? minor : BigInt(minor);
  const text = formatMoney(value, currency, locale, { signDisplay: signed ? "exceptZero" : "auto" });
  return (
    <bdi
      dir="ltr"
      className={cn(
        "tabular whitespace-nowrap",
        signed && value > 0n && "text-success",
        signed && value < 0n && "text-foreground",
        className,
      )}
    >
      {text}
    </bdi>
  );
}
