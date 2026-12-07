import { Suspense } from "react";
import Link from "next/link";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireStaffPage } from "@/features/admin/guard";
import { listCards } from "@/features/admin/queries";
import { AdminShell, AdminSkeleton, DataTable, Td } from "@/components/admin/AdminShell";

/** Card management records (fictional demo cards). */
export default function AdminCards({ params }: PageProps<"/[locale]/admin/cards">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[locale]/admin/cards">["params"] }) {
  setRequestLocale((await params).locale as AppLocale);
  const staff = await requireStaffPage();
  const [rows, t, tc, format] = await Promise.all([listCards(), getTranslations("admin"), getTranslations("cards"), getFormatter()]);
  return (
    <AdminShell active="cards" roles={staff.roles} title={t("cards.title")}>
      <p className="mb-4 text-sm text-muted-foreground">{t("cards.note")}</p>
      <DataTable head={[t("transactions.customer"), t("cards.type"), t("cards.number"), t("cards.status"), t("cards.created")]} testId="admin-cards">
        {rows.map((c) => {
          const owner = (c.profiles as { email?: string } | null)?.email;
          return (
            <tr key={c.id}>
              <Td>
                <Link href={`/admin/customers/${c.user_id}`} className="text-interactive underline">
                  <bdi dir="ltr">{owner ?? c.user_id}</bdi>
                </Link>
              </Td>
              <Td>{tc(`types.${c.card_type}`)}</Td>
              <Td>
                <bdi dir="ltr" className="tabular">
                  •••• {c.last4}
                </bdi>
              </Td>
              <Td>{tc(`status.${c.card_status}`)}</Td>
              <Td>{format.dateTime(new Date(c.created_at), { dateStyle: "medium" })}</Td>
            </tr>
          );
        })}
      </DataTable>
    </AdminShell>
  );
}
