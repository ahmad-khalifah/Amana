import { Suspense } from "react";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { SUPER_ADMIN } from "@/lib/auth/require";
import { requireStaffPage } from "@/features/admin/guard";
import { listStaff } from "@/features/admin/queries";
import { grantStaffRole, revokeStaffRole } from "@/features/admin/actions";
import { AdminShell, AdminSkeleton, DataTable, Td } from "@/components/admin/AdminShell";
import { ActionForm } from "@/components/admin/ActionForm";
import { SubmitButton } from "@/components/forms/FormParts";
import { Input, Label } from "@/components/ui/field";

const ROLES = ["support_agent", "operations_admin", "super_admin"] as const;

/** Staff and their roles (super admins only). Grants and revocations are audited. */
export default function AdminStaff({ params }: PageProps<"/[locale]/admin/staff">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/[locale]/admin/staff">["params"] }) {
  setRequestLocale((await params).locale as AppLocale);
  const staff = await requireStaffPage(SUPER_ADMIN);
  const [rows, t, format] = await Promise.all([listStaff(), getTranslations("admin"), getFormatter()]);
  return (
    <AdminShell active="staff" roles={staff.roles} title={t("staff.title")}>
      <div className="flex max-w-4xl flex-col gap-8">
        <DataTable head={[t("customers.name"), t("customers.email"), t("staff.roles"), t("staff.since")]} testId="staff">
          {rows.map((s) => (
            <tr key={s.user_id}>
              <Td>{s.full_name || "—"}</Td>
              <Td>
                <bdi dir="ltr">{s.email}</bdi>
              </Td>
              <Td>
                <ul className="flex flex-col gap-2">
                  {s.roles.map((r) => (
                    <li key={r} className="flex items-center gap-3">
                      <span>{t(`roles.${r}`)}</span>
                      {s.user_id === staff.userId && r === "super_admin" ? null : (
                        <ActionForm action={revokeStaffRole} className="gap-1">
                          <input type="hidden" name="userId" value={s.user_id} />
                          <input type="hidden" name="role" value={r} />
                          <SubmitButton variant="ghost" size="sm" block={false}>
                            {t("staff.revoke")}
                          </SubmitButton>
                        </ActionForm>
                      )}
                    </li>
                  ))}
                </ul>
              </Td>
              <Td>{format.dateTime(new Date(s.granted_at), { dateStyle: "medium" })}</Td>
            </tr>
          ))}
        </DataTable>

        <section className="flex max-w-md flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold">{t("staff.grant")}</h2>
          <p className="text-sm text-muted-foreground">{t("staff.grantNote")}</p>
          <ActionForm action={grantStaffRole}>
            <Label htmlFor="email">{t("customers.email")}</Label>
            <Input id="email" name="email" type="email" dir="ltr" className="text-start" required />
            <Label htmlFor="role">{t("staff.role")}</Label>
            <select id="role" name="role" defaultValue="support_agent" className="h-12 rounded-[var(--radius-control)] border border-border bg-surface px-3">
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(`roles.${r}`)}
                </option>
              ))}
            </select>
            <SubmitButton variant="primary">{t("staff.grantButton")}</SubmitButton>
          </ActionForm>
        </section>
      </div>
    </AdminShell>
  );
}
