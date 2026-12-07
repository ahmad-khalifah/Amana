-- Amana · Phase 1 · Row Level Security and table privileges
--
-- Principles
--   * RLS is enabled on every table in public. A table with no policy for an action denies it.
--   * Customers read their own rows. They never insert, update or delete money tables.
--   * Staff policies require a role AND an MFA (aal2) session: see private.is_staff().
--   * Ledger tables live in the unexposed "ledger" schema; customers read them only through
--     the get_my_* functions.
--   * Table privileges are trimmed as a second line of defence under RLS.

-- ---------------------------------------------------------------------------
-- Baseline: nothing for anon; read-only for authenticated unless granted below.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke insert, update, delete, truncate, references, trigger on all tables in schema public from authenticated;
grant select on all tables in schema public to authenticated;
revoke all on all tables in schema ledger from public, anon, authenticated;

-- Reference data readable before sign-in (currency list on the landing page)
grant select on public.currencies to anon;

-- Column-level write grants for customers
grant update (full_name, phone_number, preferred_language, country) on public.profiles to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant insert (user_id, category, subject, description, related_transaction_id) on public.support_tickets to authenticated;
grant insert (ticket_id, author_id, body, is_staff) on public.support_ticket_messages to authenticated;
grant update (status, assigned_to) on public.support_tickets to authenticated;  -- staff only, by policy

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere in public
-- ---------------------------------------------------------------------------
alter table public.currencies              enable row level security;
alter table public.app_settings            enable row level security;
alter table public.profiles                enable row level security;
alter table public.user_roles              enable row level security;
alter table public.identity_checks         enable row level security;
alter table public.audit_logs              enable row level security;
alter table public.wallets                 enable row level security;
alter table public.exchange_rates          enable row level security;
alter table public.fee_schedules           enable row level security;
alter table public.exchange_quotes         enable row level security;
alter table public.transaction_limits      enable row level security;
alter table public.cards                   enable row level security;
alter table public.card_events             enable row level security;
alter table public.card_delivery_addresses enable row level security;
alter table public.notifications           enable row level security;
alter table public.support_tickets         enable row level security;
alter table public.support_ticket_messages enable row level security;

-- Ledger tables are not exposed, but RLS is on anyway (deny by default).
alter table ledger.accounts         enable row level security;
alter table ledger.account_balances enable row level security;
alter table ledger.transactions     enable row level security;
alter table ledger.entries          enable row level security;

-- ---------------------------------------------------------------------------
-- Reference and configuration
-- ---------------------------------------------------------------------------
create policy currencies_read on public.currencies for select to anon, authenticated using (true);
create policy rates_read on public.exchange_rates for select to authenticated using (true);
create policy fees_read on public.fee_schedules for select to authenticated using (true);
create policy limits_read on public.transaction_limits for select to authenticated using (true);
create policy settings_read_staff on public.app_settings for select to authenticated using ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- Identity
-- ---------------------------------------------------------------------------
create policy profiles_read_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_read_staff on public.profiles for select to authenticated
  using ((select private.is_staff()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy roles_read_own on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));
create policy roles_read_super on public.user_roles for select to authenticated
  using ((select private.is_super_admin()));

create policy identity_read_own on public.identity_checks for select to authenticated
  using (user_id = (select auth.uid()));
create policy identity_read_staff on public.identity_checks for select to authenticated
  using ((select private.is_staff()));

create policy audit_read_operations on public.audit_logs for select to authenticated
  using ((select private.is_operations()));

-- ---------------------------------------------------------------------------
-- Money (read only)
-- ---------------------------------------------------------------------------
create policy wallets_read_own on public.wallets for select to authenticated
  using (user_id = (select auth.uid()));
create policy wallets_read_staff on public.wallets for select to authenticated
  using ((select private.is_staff()));

create policy quotes_read_own on public.exchange_quotes for select to authenticated
  using (user_id = (select auth.uid()));
create policy quotes_read_staff on public.exchange_quotes for select to authenticated
  using ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- Cards
-- ---------------------------------------------------------------------------
create policy cards_read_own on public.cards for select to authenticated
  using (user_id = (select auth.uid()));
create policy cards_read_staff on public.cards for select to authenticated
  using ((select private.is_staff()));

create policy card_events_read_own on public.card_events for select to authenticated
  using (exists (select 1 from public.cards c where c.id = card_id and c.user_id = (select auth.uid())));
create policy card_events_read_staff on public.card_events for select to authenticated
  using ((select private.is_staff()));

create policy card_addresses_read_own on public.card_delivery_addresses for select to authenticated
  using (exists (select 1 from public.cards c where c.id = card_id and c.user_id = (select auth.uid())));
create policy card_addresses_read_staff on public.card_delivery_addresses for select to authenticated
  using ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create policy notifications_read_own on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_mark_read_own on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Support
-- ---------------------------------------------------------------------------
create policy tickets_read_own on public.support_tickets for select to authenticated
  using (user_id = (select auth.uid()));
create policy tickets_read_staff on public.support_tickets for select to authenticated
  using ((select private.is_staff()));
create policy tickets_create_own on public.support_tickets for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (related_transaction_id is null or exists (
      select 1 from public.get_my_transaction(related_transaction_id)))
  );
create policy tickets_update_staff on public.support_tickets for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

create policy ticket_messages_read_own on public.support_ticket_messages for select to authenticated
  using (exists (select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = (select auth.uid())));
create policy ticket_messages_read_staff on public.support_ticket_messages for select to authenticated
  using ((select private.is_staff()));
create policy ticket_messages_create_own on public.support_ticket_messages for insert to authenticated
  with check (
    author_id = (select auth.uid()) and is_staff = false
    and exists (select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = (select auth.uid()))
  );
create policy ticket_messages_create_staff on public.support_ticket_messages for insert to authenticated
  with check (author_id = (select auth.uid()) and is_staff = true and (select private.is_staff()));

-- ---------------------------------------------------------------------------
-- Future tables: deny anon by default, require explicit grants.
-- ---------------------------------------------------------------------------
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke insert, update, delete, truncate on tables from authenticated;
alter default privileges in schema public revoke execute on functions from public, anon;
