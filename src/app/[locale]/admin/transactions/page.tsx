import { Suspense } from "react";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireStaffPage } from "@/features/admin/guard";
import { isUuid, listTransactions } from "@/features/admin/queries";
import { TRANSACTION_TYPES } from "@/features/wallet/types";
import { AdminShell, AdminSkeleton } from "@/components/admin/AdminShell";
import { TxTable } from "@/components/admin/TxTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

const STATUSES = ["pending", "successful", "failed", "reversed"] as const;

/** All transactions, newest first, filterable by type, status, reference and customer. */
export default function AdminTransactions({ params, searchParams }: PageProps<"/[locale]/admin/transactions">) {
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
  params: PageProps<"/[locale]/admin/transactions">["params"];
  searchParams: PageProps<"/[locale]/admin/transactions">["searchParams"];
}) {
  setRequestLocale((await params).locale as AppLocale);
  const staff = await requireStaffPage();
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const type = (TRANSACTION_TYPES as string[]).includes(one("type")) ? one("type") : "";
  const status = (STATUSES as readonly string[]).includes(one("status")) ? one("status") : "";
  const reference = one("reference");
  const user = isUuid(one("user")) ? one("user") : "";
  const cursor = one("before");
  const cut = cursor.lastIndexOf("_");
  const before = cut > 0 && isUuid(cursor.slice(cut + 1)) && !Number.isNaN(Date.parse(cursor.slice(0, cut))) ? { createdAt: cursor.slice(0, cut), id: cursor.slice(cut + 1) } : undefined;

  const [rows, t] = await Promise.all([
    listTransactions({ type: type || undefined, status: status || undefined, reference, userId: user || undefined, before, limit: 51 }),
    getTranslations("admin"),
  ]);
  const page = rows.slice(0, 50);
  const last = page.at(-1);
  const next =
    rows.length > 50 && last
      ? `?${new URLSearchParams({ ...(type ? { type } : {}), ...(status ? { status } : {}), ...(reference ? { reference } : {}), ...(user ? { user } : {}), before: `${last.created_at}_${last.transaction_id}` })}`
      : null;

  return (
    <AdminShell active="transactions" roles={staff.roles} title={t("transactions.title")}>
      <form className="mb-5 flex flex-wrap items-end gap-3" role="search">
        {user ? <input type="hidden" name="user" value={user} /> : null}
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm font-medium">
          {t("transactions.reference")}
          <Input name="reference" defaultValue={reference} dir="ltr" className="text-start" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("transactions.type")}
          <select name="type" defaultValue={type} className="h-12 rounded-[var(--radius-control)] border border-border bg-surface px-3">
            <option value="">{t("all")}</option>
            {TRANSACTION_TYPES.map((x) => (
              <option key={x} value={x}>
                {t(`txType.${x}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("transactions.status")}
          <select name="status" defaultValue={status} className="h-12 rounded-[var(--radius-control)] border border-border bg-surface px-3">
            <option value="">{t("all")}</option>
            {STATUSES.map((x) => (
              <option key={x} value={x}>
                {t(`txStatus.${x}`)}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="primary">
          {t("filter")}
        </Button>
      </form>
      {user ? (
        <p className="mb-3 text-sm">
          {t("transactions.oneCustomer")}{" "}
          <Link href="/admin/transactions" className="font-semibold text-interactive underline">
            {t("transactions.clear")}
          </Link>
        </p>
      ) : null}
      <TxTable rows={page} />
      <div className="mt-4 flex justify-end">
        {next ? (
          <Link href={next} className="font-semibold text-interactive underline">
            {t("next")}
          </Link>
        ) : null}
      </div>
    </AdminShell>
  );
}
