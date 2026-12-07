import { Suspense } from "react";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { OPERATIONS } from "@/lib/auth/require";
import { requireStaffPage } from "@/features/admin/guard";
import { getTransaction } from "@/features/admin/queries";
import { reverseTransaction } from "@/features/admin/actions";
import { AdminShell, AdminSkeleton, DataTable, Td } from "@/components/admin/AdminShell";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminMoney } from "@/components/admin/Money";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { SubmitButton } from "@/components/forms/FormParts";
import { Label } from "@/components/ui/field";

/** One journal with its ledger entries. Operations staff can reverse it with a reason. Viewing is audited. */
export default function AdminTransaction({ params }: PageProps<"/[locale]/admin/transactions/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-end font-medium">{children}</dd>
    </div>
  );
}

async function Content({ params }: { params: PageProps<"/[locale]/admin/transactions/[id]">["params"] }) {
  const { locale, id } = await params;
  setRequestLocale(locale as AppLocale);
  const staff = await requireStaffPage();
  const tx = await getTransaction(id);
  if (!tx) notFound();
  const [t, format] = await Promise.all([getTranslations("admin"), getFormatter()]);
  const date = (v: string | null) => (v ? format.dateTime(new Date(v), { dateStyle: "medium", timeStyle: "medium" }) : "—");
  const canReverse =
    staff.roles.some((r) => OPERATIONS.includes(r)) && tx.status === "successful" && tx.transaction_type !== "reversal" && tx.posting_status === "posted";

  return (
    <AdminShell active="transactions" roles={staff.roles} title={t("transactions.detail")}>
      <div className="flex max-w-3xl flex-col gap-8">
        <section className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
          <dl className="flex flex-col divide-y divide-border" data-testid="admin-transaction">
            <Row label={t("transactions.reference")}>
              <bdi dir="ltr" className="break-all font-mono text-sm">
                {tx.reference}
              </bdi>
            </Row>
            <Row label={t("transactions.customer")}>
              {tx.user_id ? (
                <Link href={`/admin/customers/${tx.user_id}`} className="text-interactive underline">
                  <bdi dir="ltr">{tx.user_email}</bdi>
                </Link>
              ) : (
                "—"
              )}
            </Row>
            <Row label={t("transactions.type")}>{t(`txType.${tx.transaction_type}`)}</Row>
            <Row label={t("transactions.amount")}>
              <AdminMoney minor={tx.primary_amount_minor} currency={tx.primary_currency} />
            </Row>
            <Row label={t("transactions.status")}>
              <StatusBadge status={tx.status} />
            </Row>
            <Row label={t("transactions.posting")}>{tx.posting_status}</Row>
            <Row label={t("transactions.mode")}>{tx.mode}</Row>
            <Row label={t("transactions.when")}>{date(tx.created_at)}</Row>
            <Row label={t("transactions.idempotencyKey")}>
              <code dir="ltr" className="break-all text-xs">
                {tx.idempotency_key}
              </code>
            </Row>
            {tx.reverses_transaction_id ? (
              <Row label={t("transactions.reverses")}>
                <Link href={`/admin/transactions/${tx.reverses_transaction_id}`} className="text-interactive underline">
                  {t("transactions.open")}
                </Link>
              </Row>
            ) : null}
            {tx.reversed_by ? (
              <Row label={t("transactions.reversedBy")}>
                <Link href={`/admin/transactions/${tx.reversed_by}`} className="text-interactive underline">
                  {t("transactions.open")}
                </Link>
              </Row>
            ) : null}
          </dl>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t("transactions.entries")}</h2>
          <DataTable head={[t("transactions.account"), t("transactions.direction"), t("transactions.amount")]} testId="entries">
            {tx.entries.map((e, i) => (
              <tr key={i}>
                <Td>{t(`accountType.${e.account_type}`)}</Td>
                <Td>{t(`direction.${e.direction}`)}</Td>
                <Td>
                  <AdminMoney minor={e.amount_minor} currency={e.currency} />
                </Td>
              </tr>
            ))}
          </DataTable>
          <p className="text-sm text-muted-foreground">{t("transactions.entriesNote")}</p>
        </section>

        {canReverse ? (
          <section className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-danger/40 bg-surface p-5">
            <h2 className="text-lg font-semibold">{t("transactions.reverseTitle")}</h2>
            <p className="text-sm text-muted-foreground">{t("transactions.reverseNote")}</p>
            <ActionForm action={reverseTransaction}>
              <input type="hidden" name="transactionId" value={tx.id} />
              <input type="hidden" name="idempotencyKey" value={`rev-${randomUUID()}`} />
              <div className="flex flex-col gap-2">
                <Label htmlFor="reason">{t("transactions.reason")}</Label>
                <textarea id="reason" name="reason" required minLength={10} maxLength={500} rows={3} className="rounded-[var(--radius-control)] border border-border bg-surface p-3" />
              </div>
              <label className="flex items-center gap-3 text-sm">
                <input type="checkbox" name="confirm" value="yes" className="size-5" />
                {t("transactions.confirmReverse")}
              </label>
              <SubmitButton variant="danger">{t("transactions.reverse")}</SubmitButton>
            </ActionForm>
          </section>
        ) : null}
      </div>
    </AdminShell>
  );
}
