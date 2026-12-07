import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/i18n/config";
import { requireStaffPage } from "@/features/admin/guard";
import { getCustomer, listCards, listTickets, listTransactions, listWallets, recordCustomerView } from "@/features/admin/queries";
import { AdminShell, AdminSkeleton, DataTable, Td } from "@/components/admin/AdminShell";
import { AdminMoney } from "@/components/admin/Money";
import { TxTable } from "@/components/admin/TxTable";

/** One customer's account, wallets, cards, recent transactions and tickets. Opening it is audited. */
export default function Customer({ params }: PageProps<"/[locale]/admin/customers/[id]">) {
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

async function Content({ params }: { params: PageProps<"/[locale]/admin/customers/[id]">["params"] }) {
  const { locale, id } = await params;
  setRequestLocale(locale as AppLocale);
  const staff = await requireStaffPage();
  const customer = await getCustomer(id);
  if (!customer) notFound();
  await recordCustomerView(customer.id);
  const [wallets, cards, txs, tickets, t, tc, format] = await Promise.all([
    listWallets({ userId: customer.id }),
    listCards({ userId: customer.id }),
    listTransactions({ userId: customer.id, limit: 20 }),
    listTickets({ userId: customer.id }),
    getTranslations("admin"),
    getTranslations("cards"),
    getFormatter(),
  ]);
  const date = (v: string | null) => (v ? format.dateTime(new Date(v), { dateStyle: "medium", timeStyle: "short" }) : "—");

  return (
    <AdminShell active="customers" roles={staff.roles} title={customer.full_name || customer.email}>
      <div className="flex flex-col gap-8">
        <p className="text-sm text-muted-foreground">{t("customers.viewAudited")}</p>
        <section className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
          <h2 className="mb-2 text-lg font-semibold">{t("customers.account")}</h2>
          <dl className="flex flex-col divide-y divide-border" data-testid="customer-account">
            <Row label={t("customers.email")}>
              <bdi dir="ltr">{customer.email}</bdi>
            </Row>
            <Row label={t("customers.phone")}>
              <bdi dir="ltr">{customer.phone_number ?? "—"}</bdi>
            </Row>
            <Row label={t("customers.country")}>{customer.country}</Row>
            <Row label={t("customers.language")}>{customer.preferred_language}</Row>
            <Row label={t("customers.status")}>{t(`onboarding.${customer.onboarding_status}`)}</Row>
            <Row label={t("customers.terms")}>{customer.terms_version ? `${customer.terms_version} · ${date(customer.terms_accepted_at)}` : "—"}</Row>
            <Row label={t("customers.joined")}>{date(customer.created_at)}</Row>
          </dl>
          <p className="mt-3 text-sm text-muted-foreground">{t("customers.identityNote")}</p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t("nav.wallets")}</h2>
          <DataTable head={[t("wallets.currency"), t("wallets.balance"), t("wallets.status"), t("wallets.mode")]}>
            {wallets.map((w) => (
              <tr key={w.wallet_id}>
                <Td>{w.currency}</Td>
                <Td>
                  <AdminMoney minor={w.balance_minor} currency={w.currency} />
                </Td>
                <Td>{w.status}</Td>
                <Td>{w.mode}</Td>
              </tr>
            ))}
          </DataTable>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t("nav.cards")}</h2>
          <DataTable head={[t("cards.type"), t("cards.number"), t("cards.status"), t("cards.created")]}>
            {cards.map((c) => (
              <tr key={c.id}>
                <Td>{tc(`types.${c.card_type}`)}</Td>
                <Td>
                  <bdi dir="ltr" className="tabular">
                    •••• {c.last4}
                  </bdi>
                </Td>
                <Td>{tc(`status.${c.card_status}`)}</Td>
                <Td>{date(c.created_at)}</Td>
              </tr>
            ))}
          </DataTable>
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{t("nav.transactions")}</h2>
            <Link href={`/admin/transactions?user=${customer.id}`} className="text-sm font-semibold text-interactive underline">
              {t("customers.allTransactions")}
            </Link>
          </div>
          <TxTable rows={txs} />
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t("nav.support")}</h2>
          <DataTable head={[t("support.subject"), t("support.status"), t("support.updated")]}>
            {tickets.map((k) => (
              <tr key={k.id}>
                <Td>
                  <Link href={`/admin/support/${k.id}`} className="font-semibold text-interactive underline">
                    {k.subject}
                  </Link>
                </Td>
                <Td>{t(`ticketStatus.${k.status}`)}</Td>
                <Td>{date(k.updated_at)}</Td>
              </tr>
            ))}
          </DataTable>
        </section>
      </div>
    </AdminShell>
  );
}
