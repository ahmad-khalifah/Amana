import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";
import { LogoSymbol } from "@/components/brand/Logo";
import { MoneyAmount } from "@/components/brand/MoneyAmount";
import type { WalletView } from "@/features/wallet/queries";

/** Emerald balance card. The naira card leads; riyal is the travel wallet. */
export function WalletCard({ wallet, masked = false }: { wallet: WalletView; masked?: boolean }) {
  const t = useTranslations("wallet");
  return (
    <Link
      href={`/wallet/${wallet.currency}`}
      data-testid={`wallet-${wallet.currency}`}
      className="relative block overflow-hidden rounded-[var(--radius-card)] bg-primary p-5 text-primary-foreground hover:bg-cocoa-deep"
    >
      <LogoSymbol tone="reversed" small className="absolute -bottom-12 -end-8 h-36 opacity-10" />
      <span className="flex items-center justify-between text-sm text-[#c9b8a6]">
        {t(`names.${wallet.currency}`)}
        <ChevronRight aria-hidden className="size-5 rtl:-scale-x-100" />
      </span>
      <span className="mt-1 block text-3xl font-semibold">
        <MoneyAmount minor={wallet.balanceMinor} currency={wallet.currency} masked={masked} />
      </span>
    </Link>
  );
}
