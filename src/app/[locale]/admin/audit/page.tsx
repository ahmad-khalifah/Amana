import { Suspense } from "react";
import Link from "next/link";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { OPERATIONS } from "@/lib/auth/require";
import { requireStaffPage } from "@/features/admin/guard";
import { emailsFor, listAudit } from "@/features/admin/queries";
import { AdminShell, AdminSkeleton, DataTable, Td } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

/** The append-only audit log (operations admins and super admins). */
export default function AdminAudit({ params, searchParams }: PageProps<"/[locale]/admin/audit">) {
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
  params: PageProps<"/[locale]/admin/audit">["params"];
  searchParams: PageProps<"/[locale]/admin/audit">["searchParams"];
}) {
  setRequestLocale((await params).locale as AppLocale);
  const staff = await requireStaffPage(OPERATIONS);
  const sp = await searchParams;
  const action = typeof sp.action === "string" ? sp.action : "";
  const resource = typeof sp.resource === "string" ? sp.resource : "";
  const beforeId = Number(typeof sp.before === "string" ? sp.before : 0) || undefined;
  const [rows, t, format] = await Promise.all([listAudit({ action, resourceId: resource, beforeId }), getTranslations("admin"), getFormatter()]);
  const actors = await emailsFor(rows.map((r) => r.actor_id));
  const last = rows.at(-1);
  const next = rows.length === 100 && last ? `?${new URLSearchParams({ ...(action ? { action } : {}), ...(resource ? { resource } : {}), before: String(last.id) })}` : null;

  return (
    <AdminShell active="audit" roles={staff.roles} title={t("audit.title")}>
      <p className="mb-4 text-sm text-muted-foreground">{t("audit.note")}</p>
      <form className="mb-5 flex flex-wrap items-end gap-3" role="search">
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm font-medium">
          {t("audit.action")}
          <Input name="action" defaultValue={action} dir="ltr" className="text-start" placeholder="card." />
        </label>
        <Button type="submit" variant="primary">
          {t("filter")}
        </Button>
      </form>
      <DataTable head={[t("audit.when"), t("audit.who"), t("audit.action"), t("audit.resource"), t("audit.details")]} testId="audit">
        {rows.map((a) => (
          <tr key={a.id}>
            <Td>{format.dateTime(new Date(a.created_at), { dateStyle: "short", timeStyle: "medium" })}</Td>
            <Td>
              <bdi dir="ltr">{(a.actor_id && actors[a.actor_id]) || a.actor_role || "—"}</bdi>
            </Td>
            <Td>
              <code dir="ltr">{a.action}</code>
            </Td>
            <Td>
              <code dir="ltr" className="text-xs">
                {a.resource_type}
                {a.resource_id ? ` ${a.resource_id.slice(0, 8)}` : ""}
              </code>
            </Td>
            <Td>
              <code dir="ltr" className="block max-w-xs truncate text-xs" title={JSON.stringify(a.metadata)}>
                {JSON.stringify(a.metadata)}
              </code>
            </Td>
          </tr>
        ))}
      </DataTable>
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
