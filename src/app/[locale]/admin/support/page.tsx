import { Suspense } from "react";
import Link from "next/link";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireStaffPage } from "@/features/admin/guard";
import { listTickets, TICKET_STATUSES } from "@/features/admin/queries";
import { AdminShell, AdminSkeleton, DataTable, Td } from "@/components/admin/AdminShell";
import { cn } from "@/lib/utils";

/** Support enquiries, most recently updated first. */
export default function AdminSupport({ params, searchParams }: PageProps<"/[locale]/admin/support">) {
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
  params: PageProps<"/[locale]/admin/support">["params"];
  searchParams: PageProps<"/[locale]/admin/support">["searchParams"];
}) {
  setRequestLocale((await params).locale as AppLocale);
  const staff = await requireStaffPage();
  const status = typeof (await searchParams).status === "string" ? ((await searchParams).status as string) : "";
  const [rows, t, format] = await Promise.all([listTickets({ status }), getTranslations("admin"), getFormatter()]);
  return (
    <AdminShell active="support" roles={staff.roles} title={t("support.title")}>
      <nav aria-label={t("support.status")} className="mb-4 flex gap-2 overflow-x-auto">
        {["", ...TICKET_STATUSES].map((s) => (
          <Link
            key={s || "all"}
            href={s ? `?status=${s}` : "?"}
            aria-current={s === status ? "true" : undefined}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium",
              s === status ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface",
            )}
          >
            {s ? t(`ticketStatus.${s}`) : t("all")}
          </Link>
        ))}
      </nav>
      <DataTable head={[t("support.subject"), t("transactions.customer"), t("support.category"), t("support.status"), t("support.updated")]} testId="tickets">
        {rows.map((k) => (
          <tr key={k.id}>
            <Td>
              <Link href={`/admin/support/${k.id}`} className="font-semibold text-interactive underline">
                {k.subject}
              </Link>
            </Td>
            <Td>
              <bdi dir="ltr">{(k.profiles as { email?: string } | null)?.email ?? "—"}</bdi>
            </Td>
            <Td>{t(`ticketCategory.${k.category}`)}</Td>
            <Td>{t(`ticketStatus.${k.status}`)}</Td>
            <Td>{format.dateTime(new Date(k.updated_at), { dateStyle: "short", timeStyle: "short" })}</Td>
          </tr>
        ))}
      </DataTable>
    </AdminShell>
  );
}
