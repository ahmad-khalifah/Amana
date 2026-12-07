import { Suspense } from "react";
import Link from "next/link";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { OPERATIONS } from "@/lib/auth/require";
import { requireStaffPage } from "@/features/admin/guard";
import { emailsFor, getOverview, listAudit } from "@/features/admin/queries";
import { AdminShell, AdminSkeleton, DataTable, Stat, Td } from "@/components/admin/AdminShell";

/** Admin overview: system activity, ledger integrity and the platform switches (read only). */
export default function AdminHome({ params }: PageProps<"/[locale]/admin">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[locale]/admin">["params"] }) {
  setRequestLocale((await params).locale as AppLocale);
  const staff = await requireStaffPage();
  const canAudit = staff.roles.some((r) => OPERATIONS.includes(r));
  const [o, t, format] = await Promise.all([getOverview(), getTranslations("admin"), getFormatter()]);
  const recent = canAudit ? await listAudit({}) : [];
  const actors = await emailsFor(recent.slice(0, 10).map((a) => a.actor_id));
  const integrityOk = o.ledger_balance_mismatches === 0 && o.ledger_unbalanced_journals === 0;

  return (
    <AdminShell active="overview" roles={staff.roles} title={t("overview.title")}>
      <div className="flex flex-col gap-8">
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label={t("overview.customers")} value={o.users_total} testId="stat-customers" />
          <Stat label={t("overview.newCustomers")} value={o.users_last_7_days} />
          <Stat label={t("overview.transactions24h")} value={o.transactions_last_24_hours} />
          <Stat label={t("overview.openTickets")} value={o.open_tickets} />
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-border bg-surface p-5" data-testid="integrity">
            <h2 className="text-lg font-semibold">{t("overview.integrity")}</h2>
            <p className={integrityOk ? "font-semibold text-success" : "font-semibold text-danger"}>
              {integrityOk ? t("overview.integrityOk") : t("overview.integrityProblem", { mismatches: o.ledger_balance_mismatches, unbalanced: o.ledger_unbalanced_journals })}
            </p>
            <p className="text-sm text-muted-foreground">{t("overview.integrityNote")}</p>
          </div>
          <div className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <h2 className="text-lg font-semibold">{t("overview.livePostings")}</h2>
            <p className="font-semibold" data-testid="live-postings">
              {o.live_postings_enabled ? t("overview.liveOn") : t("overview.liveOff")}
            </p>
            <p className="text-sm text-muted-foreground">{t("overview.liveNote")}</p>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <h2 className="text-lg font-semibold">{t("overview.onboarding")}</h2>
            <dl className="flex flex-col divide-y divide-border">
              {Object.entries(o.users_by_status).map(([status, n]) => (
                <div key={status} className="flex justify-between py-2">
                  <dt>{t(`onboarding.${status}`)}</dt>
                  <dd className="tabular font-semibold">{n}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <h2 className="text-lg font-semibold">{t("overview.cards")}</h2>
            <dl className="flex flex-col divide-y divide-border">
              {Object.entries(o.cards_by_status).map(([status, n]) => (
                <div key={status} className="flex justify-between py-2">
                  <dt>{t(`cardStatus.${status}`)}</dt>
                  <dd className="tabular font-semibold">{n}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {canAudit ? (
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">{t("overview.activity")}</h2>
              <Link href="/admin/audit" className="text-sm font-semibold text-interactive underline">
                {t("overview.allActivity")}
              </Link>
            </div>
            <DataTable head={[t("audit.when"), t("audit.who"), t("audit.action"), t("audit.resource")]}>
              {recent.slice(0, 10).map((a) => (
                <tr key={a.id}>
                  <Td>{format.dateTime(new Date(a.created_at), { dateStyle: "short", timeStyle: "medium" })}</Td>
                  <Td>{(a.actor_id && actors[a.actor_id]) || a.actor_role || "—"}</Td>
                  <Td>
                    <code dir="ltr">{a.action}</code>
                  </Td>
                  <Td>
                    <code dir="ltr" className="text-xs">
                      {a.resource_type}
                    </code>
                  </Td>
                </tr>
              ))}
            </DataTable>
          </section>
        ) : null}
      </div>
    </AdminShell>
  );
}
