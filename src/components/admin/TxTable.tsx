import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { DataTable, Td } from "@/components/admin/AdminShell";
import { AdminMoney } from "@/components/admin/Money";
import type { AdminTransaction } from "@/features/admin/queries";

export function TxTable({ rows }: { rows: AdminTransaction[] }) {
  const t = useTranslations("admin");
  const format = useFormatter();
  return (
    <DataTable
      head={[t("transactions.reference"), t("transactions.customer"), t("transactions.type"), t("transactions.amount"), t("transactions.status"), t("transactions.when")]}
      testId="admin-transactions"
    >
      {rows.map((x) => (
        <tr key={x.transaction_id}>
          <Td>
            <Link href={`/admin/transactions/${x.transaction_id}`} className="font-mono text-xs font-semibold text-interactive underline">
              <bdi dir="ltr">{x.reference}</bdi>
            </Link>
          </Td>
          <Td>
            <bdi dir="ltr">{x.user_email ?? "—"}</bdi>
          </Td>
          <Td>{t(`txType.${x.transaction_type}`)}</Td>
          <Td>
            <AdminMoney minor={x.primary_amount_minor} currency={x.primary_currency} />
          </Td>
          <Td>
            <StatusBadge status={x.status} />
          </Td>
          <Td>{format.dateTime(new Date(x.created_at), { dateStyle: "short", timeStyle: "short" })}</Td>
        </tr>
      ))}
    </DataTable>
  );
}
