-- Amana · Phase 1 · Exchange, limits, cards, notifications and support tables
-- Tables only; behaviour lives in the operations migration.

-- ---------------------------------------------------------------------------
-- Exchange
-- ---------------------------------------------------------------------------
create table public.exchange_rates (
  id             uuid primary key default gen_random_uuid(),
  base_currency  char(3) not null references public.currencies (code),
  quote_currency char(3) not null references public.currencies (code),
  -- units of quote currency per ONE unit of base currency (major units), e.g. SAR per NGN
  rate           numeric(24, 12) not null check (rate > 0),
  source         text not null check (source in ('demo_manual')),
  set_by         uuid references public.profiles (id),
  effective_at   timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  check (base_currency <> quote_currency)
);
comment on table public.exchange_rates is 'Demonstration rates set by operations admins. Never an executable live FX quote.';
create index exchange_rates_pair_idx on public.exchange_rates (base_currency, quote_currency, effective_at desc);

create table public.fee_schedules (
  id             uuid primary key default gen_random_uuid(),
  base_currency  char(3) not null references public.currencies (code),
  quote_currency char(3) not null references public.currencies (code),
  fixed_minor    bigint not null default 0 check (fixed_minor >= 0),
  percent_bps    integer not null default 0 check (percent_bps between 0 and 10000),
  effective_at   timestamptz not null default now(),
  created_by     uuid references public.profiles (id),
  created_at     timestamptz not null default now()
);
comment on column public.fee_schedules.percent_bps is 'Basis points: 100 = 1%. Integer, never a float.';
create index fee_schedules_pair_idx on public.fee_schedules (base_currency, quote_currency, effective_at desc);

create table public.exchange_quotes (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references public.profiles (id) on delete restrict,
  base_currency            char(3) not null references public.currencies (code),
  quote_currency           char(3) not null references public.currencies (code),
  source_amount_minor      bigint not null check (source_amount_minor > 0),
  fee_minor                bigint not null check (fee_minor >= 0),
  total_debit_minor        bigint not null check (total_debit_minor > 0),
  rate                     numeric(24, 12) not null check (rate > 0),
  rate_id                  uuid not null references public.exchange_rates (id),
  destination_amount_minor bigint not null check (destination_amount_minor > 0),
  mode                     public.money_mode not null default 'demo',
  expires_at               timestamptz not null,
  consumed_at              timestamptz,
  transaction_id           uuid unique references ledger.transactions (id),
  created_at               timestamptz not null default now(),
  check (total_debit_minor = source_amount_minor + fee_minor)
);
create index exchange_quotes_user_idx on public.exchange_quotes (user_id, created_at desc);

alter table ledger.transactions
  add constraint transactions_quote_fk foreign key (quote_id) references public.exchange_quotes (id);

-- ---------------------------------------------------------------------------
-- Limits
-- ---------------------------------------------------------------------------
create table public.transaction_limits (
  id                        uuid primary key default gen_random_uuid(),
  tier                      text not null,
  currency                  char(3) not null references public.currencies (code),
  per_transaction_max_minor bigint not null check (per_transaction_max_minor > 0),
  daily_max_minor           bigint not null check (daily_max_minor > 0),
  monthly_max_minor         bigint not null check (monthly_max_minor > 0),
  unique (tier, currency)
);

-- ---------------------------------------------------------------------------
-- Cards (fictional data only in the MVP)
-- ---------------------------------------------------------------------------
create type public.card_type as enum ('physical', 'virtual');
create type public.card_status as enum (
  'requested', 'in_production', 'dispatched', 'delivered', 'active', 'frozen', 'cancelled'
);

create table public.cards (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete restrict,
  wallet_id          uuid not null references public.wallets (id) on delete restrict,
  card_type          public.card_type not null,
  card_status        public.card_status not null default 'requested',
  last4              char(4) check (last4 ~ '^[0-9]{4}$'),
  provider_reference text,
  is_fictional       boolean not null default true,
  mode               public.money_mode not null default 'demo',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  -- Never a real card in demo mode; never full card numbers anywhere (no column exists for them).
  check (mode = 'live' or is_fictional)
);
create index cards_user_idx on public.cards (user_id);
create trigger cards_set_updated_at before update on public.cards
  for each row execute function private.set_updated_at();

create table public.card_events (
  id         bigint generated always as identity primary key,
  card_id    uuid not null references public.cards (id) on delete restrict,
  event_type text not null check (event_type in (
    'requested', 'in_production', 'dispatched', 'delivered', 'activated', 'frozen', 'unfrozen', 'cancelled'
  )),
  actor_id   uuid,
  created_at timestamptz not null default now()
);
create index card_events_card_idx on public.card_events (card_id, created_at desc);
create trigger card_events_append_only before update or delete on public.card_events
  for each row execute function private.prevent_mutation();

create table public.card_delivery_addresses (
  card_id       uuid primary key references public.cards (id) on delete restrict,
  address_line1 text not null check (char_length(address_line1) <= 200),
  address_line2 text check (char_length(address_line2) <= 200),
  city          text not null check (char_length(city) <= 100),
  state_region  text check (char_length(state_region) <= 100),
  country       char(2) not null check (country ~ '^[A-Z]{2}$'),
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Notifications (stored as translation keys)
-- ---------------------------------------------------------------------------
create table public.notifications (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete restrict,
  title_key         text not null,
  message_key       text not null,
  params            jsonb not null default '{}'::jsonb,
  notification_type text not null check (notification_type in ('transaction', 'card', 'security', 'support', 'general')),
  read_at           timestamptz,
  created_at        timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Support
-- ---------------------------------------------------------------------------
create type public.ticket_category as enum ('transaction_issue', 'account', 'general');
create type public.ticket_status as enum ('open', 'in_progress', 'waiting_on_customer', 'resolved', 'closed');

create table public.support_tickets (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references public.profiles (id) on delete restrict,
  category               public.ticket_category not null,
  subject                text not null check (char_length(subject) between 3 and 200),
  description            text not null check (char_length(description) between 1 and 5000),
  status                 public.ticket_status not null default 'open',
  related_transaction_id uuid references ledger.transactions (id),
  assigned_to            uuid references public.profiles (id),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create index support_tickets_user_idx on public.support_tickets (user_id, created_at desc);
create index support_tickets_status_idx on public.support_tickets (status, created_at);
create trigger support_tickets_set_updated_at before update on public.support_tickets
  for each row execute function private.set_updated_at();

create table public.support_ticket_messages (
  id         bigint generated always as identity primary key,
  ticket_id  uuid not null references public.support_tickets (id) on delete restrict,
  author_id  uuid not null references public.profiles (id) on delete restrict,
  body       text not null check (char_length(body) between 1 and 5000),
  is_staff   boolean not null default false,
  created_at timestamptz not null default now()
);
create index support_ticket_messages_ticket_idx on public.support_ticket_messages (ticket_id, created_at);
create trigger support_ticket_messages_append_only before update or delete on public.support_ticket_messages
  for each row execute function private.prevent_mutation();
