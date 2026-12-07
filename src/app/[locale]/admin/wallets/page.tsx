import { Suspense } from "react";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireStaffPage } from "@/features/admin/guard";
import { listWallets } from "@/features/admin/queries";
import { AdminShell, AdminSkeleton, DataTable, Td } from "@/components/admin/AdminShell";
import { AdminMoney } from "@/components/admin/Money";

/** Wallet records with balances from the ledger projection. */
export default function AdminWallets({ params, searchParams }: PageProps<"/[locale]/admin/wallets">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/admin/wallets">["params"];
  searchParams: PageProps<"/[locale]/admin/wallets">["searchParams"];
}) {
  setRequestLocale((await params).locale as AppLocale);
  const staff = await requireStaffPage();
  const sp = await searchParams;
  const page = Number(typeof sp.page === "string" ? sp.page : 0) || 0;
  const [rows, t] = await Promise.all([listWallets({ page }), getTranslations("admin")]);
  return (
    <AdminShell active="wallets" roles={staff.roles} title={t("wallets.title")}>
      <p className="mb-4 text-sm text-muted-foreground">{t("wallets.note")}</p>
      <DataTable head={[t("transactions.customer"), t("wallets.currency"), t("wallets.balance"), t("wallets.status"), t("wallets.mode")]} testId="admin-wallets">
        {rows.map((w) => (
          <tr key={w.wallet_id}>
            <Td>
              <Link href={`/admin/customers/${w.user_id}`} className="text-interactive underline">
                <bdi dir="ltr">{w.user_email}</bdi>
              </Link>
            </Td>
            <Td>{w.currency}</Td>
            <Td>
              <AdminMoney minor={w.balance_minor} currency={w.currency} />
            </Td>
            <Td>{w.status}</Td>
            <Td>{w.mode}</Td>
          </tr>
        ))}
      </DataTable>
      <div className="mt-4 flex justify-between">
        {page > 0 ? <Link href={`?page=${page - 1}`} className="font-semibold text-interactive underline">{t("previous")}</Link> : <span />}
        {rows.length === 100 ? <Link href={`?page=${page + 1}`} className="font-semibold text-interactive underline">{t("next")}</Link> : null}
      </div>
    </AdminShell>
  );
}
