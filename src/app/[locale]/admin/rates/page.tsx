import { Suspense } from "react";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { OPERATIONS } from "@/lib/auth/require";
import { requireStaffPage } from "@/features/admin/guard";
import { emailsFor, getRatesAndFees } from "@/features/admin/queries";
import { setDemoRate, setFeeSchedule } from "@/features/admin/actions";
import { displayRate } from "@/services/fx/quote";
import { AdminShell, AdminSkeleton, DataTable, Td } from "@/components/admin/AdminShell";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminMoney } from "@/components/admin/Money";
import { SubmitButton } from "@/components/forms/FormParts";
import { Input, Label } from "@/components/ui/field";

/** Demonstration exchange rates and fees. Every change is a new row and an audit entry; nothing is edited in place. */
export default function AdminRates({ params }: PageProps<"/[locale]/admin/rates">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[locale]/admin/rates">["params"] }) {
  setRequestLocale((await params).locale as AppLocale);
  const staff = await requireStaffPage();
  const canEdit = staff.roles.some((r) => OPERATIONS.includes(r));
  const [{ rates, fees }, t, format] = await Promise.all([getRatesAndFees(), getTranslations("admin"), getFormatter()]);
  const setters = await emailsFor(rates.map((r) => r.set_by));
  const current = rates[0];
  const date = (v: string) => format.dateTime(new Date(v), { dateStyle: "medium", timeStyle: "short" });

  return (
    <AdminShell active="rates" roles={staff.roles} title={t("rates.title")}>
      <div className="flex max-w-3xl flex-col gap-8">
        <p className="text-sm text-muted-foreground">{t("rates.note")}</p>
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <h2 className="text-lg font-semibold">{t("rates.currentRate")}</h2>
            <p className="tabular text-2xl font-semibold" data-testid="current-rate">
              <bdi dir="ltr">1 NGN = {current ? displayRate(String(current.rate)) : "—"} SAR</bdi>
            </p>
            {canEdit ? (
              <ActionForm action={setDemoRate}>
                <Label htmlFor="rate">{t("rates.newRate")}</Label>
                <Input id="rate" name="rate" inputMode="decimal" dir="ltr" className="tabular text-start" placeholder="0.0025" required />
                <SubmitButton variant="primary">{t("rates.saveRate")}</SubmitButton>
              </ActionForm>
            ) : null}
          </div>
          <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <h2 className="text-lg font-semibold">{t("rates.currentFee")}</h2>
            <p className="text-lg font-semibold" data-testid="current-fee">
              {fees[0] ? (
                <>
                  <AdminMoney minor={fees[0].fixed_minor} currency="NGN" /> + {t("rates.bps", { bps: fees[0].percent_bps })}
                </>
              ) : (
                "—"
              )}
            </p>
            {canEdit ? (
              <ActionForm action={setFeeSchedule}>
                <Label htmlFor="fixed">{t("rates.fixed")}</Label>
                <Input id="fixed" name="fixed" inputMode="decimal" dir="ltr" className="tabular text-start" placeholder="500" required />
                <Label htmlFor="bps">{t("rates.percent")}</Label>
                <Input id="bps" name="bps" inputMode="numeric" dir="ltr" className="tabular text-start" placeholder="50" required />
                <SubmitButton variant="primary">{t("rates.saveFee")}</SubmitButton>
              </ActionForm>
            ) : null}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t("rates.history")}</h2>
          <DataTable head={[t("rates.rate"), t("rates.source"), t("rates.setBy"), t("rates.effective")]} testId="rate-history">
            {rates.map((r) => (
              <tr key={r.id}>
                <Td>
                  <bdi dir="ltr" className="tabular">
                    {displayRate(String(r.rate))}
                  </bdi>
                </Td>
                <Td>{t("rates.demoSource")}</Td>
                <Td>{(r.set_by && setters[r.set_by]) || t("rates.seed")}</Td>
                <Td>{date(r.effective_at)}</Td>
              </tr>
            ))}
          </DataTable>
        </section>
      </div>
    </AdminShell>
  );
}
