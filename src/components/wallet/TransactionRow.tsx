import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { ArrowDownLeft, ArrowLeftRight, CreditCard, Receipt, RotateCcw, Undo2, ArrowUpRight } from "lucide-react";
import { MoneyAmount } from "@/components/brand/MoneyAmount";
import { StatusBadge } from "@/components/brand/StatusBadge";
import type { TransactionType, TransactionView } from "@/features/wallet/queries";
import type { CurrencyCode } from "@/lib/money/currencies";

const ICONS: Record<TransactionType, typeof ArrowDownLeft> = {
  deposit: ArrowDownLeft,
  withdrawal: ArrowUpRight,
  exchange: ArrowLeftRight,
  card_payment: CreditCard,
  refund: RotateCcw,
  fee: Receipt,
  reversal: Undo2,
};

export type Translate = { (key: string, values?: Record<string, string>): string; has(key: string): boolean };

/** Stored values that are themselves keys (a demo merchant) become words in the reader's language. */
export function localiseParams(t: Translate, params: Record<string, string>): Record<string, string> {
  const out = { ...params };
  if (out.merchant) out.merchant = t.has(`cards.merchants.${out.merchant}`) ? t(`cards.merchants.${out.merchant}`) : out.merchant;
  return out;
}

/** Translated description from the key and values stored with the journal (never English from the DB). */
export function describeTransaction(t: Translate, tx: Pick<TransactionView, "descriptionKey" | "descriptionParams" | "type">) {
  return t.has(tx.descriptionKey) ? t(tx.descriptionKey, localiseParams(t, tx.descriptionParams)) : t(`transactions.types.${tx.type}`);
}

export function useTransactionDescription() {
  const t = useTranslations() as unknown as Translate;
  return (tx: Pick<TransactionView, "descriptionKey" | "descriptionParams" | "type">) => describeTransaction(t, tx);
}

/** One line of history. Shows the net effect on the wallet being viewed (or each wallet touched). */
export function TransactionRow({ tx, currency }: { tx: TransactionView; currency?: CurrencyCode }) {
  const format = useFormatter();
  const describe = useTransactionDescription();
  const Icon = ICONS[tx.type];
  const movements = currency ? tx.movements.filter((m) => m.currency === currency) : tx.movements;

  return (
    <li>
      <Link
        href={`/transactions/${tx.id}`}
        className="flex min-h-16 items-center gap-3 py-3 hover:bg-surface-muted/60 focus-visible:bg-surface-muted"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-muted text-primary">
          <Icon aria-hidden className={tx.type === "exchange" || tx.type === "reversal" ? "size-5 rtl:-scale-x-100" : "size-5"} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-base font-medium">{describe(tx)}</span>
          <span className="text-sm text-muted-foreground">
            {format.dateTime(new Date(tx.createdAt), { dateStyle: "medium", timeStyle: "short" })}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1 text-end">
          {movements.map((m) => (
            <MoneyAmount key={m.currency} minor={m.netMinor} currency={m.currency} signed className="text-base font-semibold" />
          ))}
          {tx.status !== "successful" ? <StatusBadge status={tx.status} /> : null}
        </span>
      </Link>
    </li>
  );
}
