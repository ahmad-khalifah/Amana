-- Amana · Phase 1 · Foundation
-- Schemas, shared types, reference tables, identity tables and helper functions.
-- Demo mode only: nothing in this migration moves money.

create extension if not exists citext with schema extensions;

-- ---------------------------------------------------------------------------
-- Schemas
--   ledger  : money tables. NOT exposed through the Data API.
--   private : security-definer helpers used inside RLS policies. NOT exposed.
-- ---------------------------------------------------------------------------
create schema if not exists ledger;
create schema if not exists private;
revoke all on schema ledger from public, anon, authenticated;
revoke all on schema private from public, anon, authenticated;
-- RLS policies call a few private helpers, so signed-in users need USAGE only.
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.app_language as enum ('en', 'ha', 'yo', 'ig', 'ar');
create type public.onboarding_status as enum (
  'started', 'email_verified', 'personal_info_completed',
  'identity_submitted', 'identity_simulated', 'terms_accepted', 'completed'
);
create type public.app_role as enum ('support_agent', 'operations_admin', 'super_admin');
create type public.money_mode as enum ('demo', 'live');
create type public.identity_check_status as enum (
  'not_started', 'submitted', 'simulated_pass', 'simulated_fail'
);

-- ---------------------------------------------------------------------------
-- Generic triggers
-- ---------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Used on every append-only table (ledger entries, audit logs, event logs).
create or replace function private.prevent_mutation()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'append_only: % on %.% is not allowed', tg_op, tg_table_schema, tg_table_name
    using errcode = 'P0001';
end;
$$;

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------
create table public.currencies (
  code       char(3) primary key check (code ~ '^[A-Z]{3}$'),
  minor_unit smallint not null check (minor_unit between 0 and 4),
  is_active  boolean not null default true
);
comment on table public.currencies is 'ISO 4217 currencies. minor_unit is the number of decimal places (NGN 2, SAR 2, KWD 3).';

create table public.app_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
comment on table public.app_settings is 'Platform switches. live_postings_enabled stays false until licensed partners exist.';

-- ---------------------------------------------------------------------------
-- Identity
-- ---------------------------------------------------------------------------
create table public.profiles (
  id                uuid primary key references auth.users (id) on delete restrict,
  full_name         text check (char_length(full_name) <= 200),
  email             extensions.citext not null unique,
  phone_number      text check (phone_number ~ '^\+[1-9][0-9]{7,14}$'),
  preferred_language public.app_language not null default 'en',
  country           char(2) not null default 'NG' check (country ~ '^[A-Z]{2}$'),
  onboarding_status public.onboarding_status not null default 'started',
  terms_version     text,
  terms_accepted_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
comment on column public.profiles.id is 'Equals auth.users.id (ADR-0004).';
comment on column public.profiles.phone_number is 'E.164 format. Collected, not yet verified (no SMS provider in the MVP).';

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

create table public.user_roles (
  user_id    uuid not null references public.profiles (id) on delete restrict,
  role       public.app_role not null,
  granted_by uuid references public.profiles (id),
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.identity_checks (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete restrict,
  provider           text not null default 'simulated' check (provider in ('simulated')),
  status             public.identity_check_status not null default 'not_started',
  provider_reference text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
comment on table public.identity_checks is 'Simulated in the MVP. No status here means "verified": see the spec, section 4.3.';
create index identity_checks_user_idx on public.identity_checks (user_id, created_at desc);
create trigger identity_checks_set_updated_at before update on public.identity_checks
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Audit log (append-only)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id            bigint generated always as identity primary key,
  actor_id      uuid,
  actor_role    text,
  action        text not null,
  resource_type text,
  resource_id   text,
  metadata      jsonb not null default '{}'::jsonb,
  request_id    text,
  created_at    timestamptz not null default now()
);
create index audit_logs_resource_idx on public.audit_logs (resource_type, resource_id, created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create trigger audit_logs_append_only before update or delete on public.audit_logs
  for each row execute function private.prevent_mutation();
create trigger audit_logs_no_truncate before truncate on public.audit_logs
  for each statement execute function private.prevent_mutation();

create or replace function private.write_audit(
  p_action text, p_resource_type text, p_resource_id text,
  p_metadata jsonb default '{}'::jsonb, p_actor_id uuid default null, p_actor_role text default null
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs (actor_id, actor_role, action, resource_type, resource_id, metadata, request_id)
  values (
    coalesce(p_actor_id, auth.uid()),
    coalesce(p_actor_role, auth.role()),
    p_action, p_resource_type, p_resource_id, coalesce(p_metadata, '{}'::jsonb),
    nullif(current_setting('request.headers', true)::jsonb ->> 'x-request-id', '')
  );
end;
$$;
revoke all on function private.write_audit(text, text, text, jsonb, uuid, text) from public;

-- ---------------------------------------------------------------------------
-- Role helpers (used inside RLS policies)
-- ---------------------------------------------------------------------------
create or replace function private.has_role(p_role public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = p_role
  );
$$;

-- Staff access additionally requires an MFA-verified session (aal2).
create or replace function private.is_mfa_session()
returns boolean language sql stable set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

create or replace function private.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_mfa_session() and exists (
    select 1 from public.user_roles r where r.user_id = auth.uid()
  );
$$;

create or replace function private.is_operations()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_mfa_session() and exists (
    select 1 from public.user_roles r
    where r.user_id = auth.uid() and r.role in ('operations_admin', 'super_admin')
  );
$$;

create or replace function private.is_super_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_mfa_session() and private.has_role('super_admin');
$$;

revoke all on function private.has_role(public.app_role), private.is_mfa_session(),
  private.is_staff(), private.is_operations(), private.is_super_admin() from public;
grant execute on function private.has_role(public.app_role), private.is_mfa_session(),
  private.is_staff(), private.is_operations(), private.is_super_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- New Auth user -> profile
-- ---------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_lang public.app_language := 'en';
begin
  if new.raw_user_meta_data ->> 'preferred_language' in ('en', 'ha', 'yo', 'ig', 'ar') then
    v_lang := (new.raw_user_meta_data ->> 'preferred_language')::public.app_language;
  end if;

  insert into public.profiles (id, email, full_name, preferred_language)
  values (
    new.id,
    new.email,
    left(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 200),
    v_lang
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Role management: super admins only, MFA session, audited.
create or replace function public.grant_role(p_user_id uuid, p_role public.app_role)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.user_roles (user_id, role, granted_by) values (p_user_id, p_role, auth.uid())
  on conflict do nothing;
  perform private.write_audit('role.granted', 'profile', p_user_id::text, jsonb_build_object('role', p_role));
end;
$$;

create or replace function public.revoke_role(p_user_id uuid, p_role public.app_role)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() and p_role = 'super_admin' then
    raise exception 'cannot_revoke_own_super_admin' using errcode = 'P0001';
  end if;
  delete from public.user_roles where user_id = p_user_id and role = p_role;
  perform private.write_audit('role.revoked', 'profile', p_user_id::text, jsonb_build_object('role', p_role));
end;
$$;

revoke all on function public.grant_role(uuid, public.app_role), public.revoke_role(uuid, public.app_role) from public, anon;
grant execute on function public.grant_role(uuid, public.app_role), public.revoke_role(uuid, public.app_role) to authenticated;
