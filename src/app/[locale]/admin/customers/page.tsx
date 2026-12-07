import { Suspense } from "react";
import Link from "next/link";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireStaffPage } from "@/features/admin/guard";
import { listCustomers, ONBOARDING_STATUSES } from "@/features/admin/queries";
import { AdminShell, AdminSkeleton, DataTable, Td } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

/** Registered users with their onboarding status; searchable by email or name. */
export default function Customers({ params, searchParams }: PageProps<"/[locale]/admin/customers">) {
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
  params: PageProps<"/[locale]/admin/customers">["params"];
  searchParams: PageProps<"/[locale]/admin/customers">["searchParams"];
}) {
  setRequestLocale((await params).locale as AppLocale);
  const staff = await requireStaffPage();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const page = Number(typeof sp.page === "string" ? sp.page : 0) || 0;
  const [{ rows, total }, t, format] = await Promise.all([listCustomers({ q, status, page }), getTranslations("admin"), getFormatter()]);
  const more = (page + 1) * 50 < total;
  const qs = (p: number) => `?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), page: String(p) })}`;

  return (
    <AdminShell active="customers" roles={staff.roles} title={t("customers.title")}>
      <form className="mb-5 flex flex-wrap items-end gap-3" role="search">
        <label className="flex min-w-60 flex-1 flex-col gap-1 text-sm font-medium">
          {t("customers.search")}
          <Input name="q" defaultValue={q} placeholder={t("customers.searchHint")} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("customers.status")}
          <select name="status" defaultValue={status} className="h-12 rounded-[var(--radius-control)] border border-border bg-surface px-3">
            <option value="">{t("all")}</option>
            {ONBOARDING_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`onboarding.${s}`)}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="primary">
          {t("filter")}
        </Button>
      </form>
      <p className="mb-3 text-sm text-muted-foreground">{t("customers.count", { count: total })}</p>
      <DataTable head={[t("customers.name"), t("customers.email"), t("customers.status"), t("customers.joined")]} testId="customers">
        {rows.map((c) => (
          <tr key={c.id}>
            <Td>
              <Link href={`/admin/customers/${c.id}`} className="font-semibold text-interactive underline">
                {c.full_name || "—"}
              </Link>
            </Td>
            <Td>
              <bdi dir="ltr">{c.email}</bdi>
            </Td>
            <Td>{t(`onboarding.${c.onboarding_status}`)}</Td>
            <Td>{format.dateTime(new Date(c.created_at), { dateStyle: "medium" })}</Td>
          </tr>
        ))}
      </DataTable>
      <div className="mt-4 flex justify-between">
        {page > 0 ? <Link href={qs(page - 1)} className="font-semibold text-interactive underline">{t("previous")}</Link> : <span />}
        {more ? <Link href={qs(page + 1)} className="font-semibold text-interactive underline">{t("next")}</Link> : null}
      </div>
    </AdminShell>
  );
}
