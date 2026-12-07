-- Amana · Phase 1 · Wallets and double-entry ledger
-- Every money movement is one row in ledger.transactions plus >= 2 rows in
-- ledger.entries whose debits equal credits per currency. Entries are immutable.

create type public.wallet_status as enum ('active', 'frozen', 'closed');
create type ledger.account_type as enum (
  'customer_wallet', 'demo_funding', 'fx_position', 'fee_revenue', 'card_settlement', 'suspense'
);
create type ledger.account_status as enum ('active', 'frozen', 'closed');
create type public.transaction_type as enum (
  'deposit', 'withdrawal', 'exchange', 'card_payment', 'refund', 'fee', 'reversal'
);
create type public.transaction_status as enum ('pending', 'successful', 'failed', 'reversed');
create type public.posting_status as enum ('unposted', 'posted');
create type ledger.entry_direction as enum ('debit', 'credit');

-- ---------------------------------------------------------------------------
-- Wallets (customer-facing; one per user, currency and mode)
-- ---------------------------------------------------------------------------
create table public.wallets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete restrict,
  currency   char(3) not null references public.currencies (code),
  status     public.wallet_status not null default 'active',
  mode       public.money_mode not null default 'demo',
  created_at timestamptz not null default now(),
  unique (user_id, currency, mode)
);

-- ---------------------------------------------------------------------------
-- Ledger accounts and their balance projection
-- ---------------------------------------------------------------------------
create table ledger.accounts (
  id           uuid primary key default gen_random_uuid(),
  wallet_id    uuid unique references public.wallets (id) on delete restrict,
  account_type ledger.account_type not null,
  currency     char(3) not null references public.currencies (code),
  mode         public.money_mode not null,
  status       ledger.account_status not null default 'active',
  created_at   timestamptz not null default now(),
  -- customer accounts belong to exactly one wallet; system accounts to none
  constraint accounts_wallet_matches_type check ((account_type = 'customer_wallet') = (wallet_id is not null)),
  constraint accounts_demo_funding_is_demo check (account_type <> 'demo_funding' or mode = 'demo')
);
create unique index accounts_one_system_account
  on ledger.accounts (account_type, currency, mode) where wallet_id is null;

-- balance_minor = sum(credits) - sum(debits), in minor units.
-- Customer wallets are credit-normal, so a positive balance is money Amana owes the customer.
create table ledger.account_balances (
  account_id    uuid primary key references ledger.accounts (id) on delete restrict,
  balance_minor bigint not null default 0,
  version       bigint not null default 0,
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Journals
-- ---------------------------------------------------------------------------
create table ledger.transactions (
  id                      uuid primary key default gen_random_uuid(),
  reference               text not null unique,
  user_id                 uuid references public.profiles (id) on delete restrict,
  transaction_type        public.transaction_type not null,
  status                  public.transaction_status not null,
  posting_status          public.posting_status not null default 'unposted',
  mode                    public.money_mode not null,
  description_key         text not null,
  description_params      jsonb not null default '{}'::jsonb,
  primary_amount_minor    bigint not null check (primary_amount_minor > 0),
  primary_currency        char(3) not null references public.currencies (code),
  idempotency_key         text not null check (char_length(idempotency_key) between 8 and 128),
  reverses_transaction_id uuid unique references ledger.transactions (id),
  quote_id                uuid,
  created_by              uuid,
  created_at              timestamptz not null default now(),
  completed_at            timestamptz,
  constraint transactions_idempotency unique nulls not distinct (user_id, idempotency_key),
  constraint transactions_reversal_shape check ((transaction_type = 'reversal') = (reverses_transaction_id is not null))
);
create index transactions_user_created_idx on ledger.transactions (user_id, created_at desc);
comment on column ledger.transactions.status is 'What the customer sees.';
comment on column ledger.transactions.posting_status is 'What the ledger did. Separate from status (spec 8.10).';
comment on column ledger.transactions.description_key is 'Translation key, rendered in the reader''s language.';

create table ledger.entries (
  id             bigint generated always as identity primary key,
  transaction_id uuid not null references ledger.transactions (id) on delete restrict,
  account_id     uuid not null references ledger.accounts (id) on delete restrict,
  direction      ledger.entry_direction not null,
  amount_minor   bigint not null check (amount_minor > 0),
  currency       char(3) not null references public.currencies (code),
  created_at     timestamptz not null default now()
);
create index entries_transaction_idx on ledger.entries (transaction_id);
create index entries_account_created_idx on ledger.entries (account_id, created_at desc);

-- Immutability: entries can never change. Journals may only move status forward.
create trigger entries_append_only before update or delete on ledger.entries
  for each row execute function private.prevent_mutation();
create trigger entries_no_truncate before truncate on ledger.entries
  for each statement execute function private.prevent_mutation();
create trigger transactions_no_delete before delete on ledger.transactions
  for each row execute function private.prevent_mutation();
create trigger transactions_no_truncate before truncate on ledger.transactions
  for each statement execute function private.prevent_mutation();

create or replace function private.guard_transaction_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (to_jsonb(new) - array['status', 'completed_at', 'posting_status'])
     is distinct from (to_jsonb(old) - array['status', 'completed_at', 'posting_status']) then
    raise exception 'immutable_transaction: only status fields may change' using errcode = 'P0001';
  end if;
  if old.posting_status = 'posted' and new.posting_status <> 'posted' then
    raise exception 'immutable_transaction: a posted journal cannot be unposted' using errcode = 'P0001';
  end if;
  if new.status is distinct from old.status and not (
       (old.status = 'pending' and new.status in ('successful', 'failed'))
    or (old.status = 'successful' and new.status = 'reversed')
  ) then
    raise exception 'invalid_status_transition: % -> %', old.status, new.status using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger transactions_guard_update before update on ledger.transactions
  for each row execute function private.guard_transaction_update();

-- ---------------------------------------------------------------------------
-- Reference generation: AMN-YYMMDD-XXXXXXXX
-- ---------------------------------------------------------------------------
create or replace function ledger.new_reference()
returns text language sql volatile set search_path = '' as $$
  select 'AMN-' || to_char(now() at time zone 'utc', 'YYMMDD') || '-'
      || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
$$;

-- An idempotency key may only be replayed for the identical request.
create or replace function ledger.assert_same_request(
  p_existing ledger.transactions, p_type public.transaction_type, p_amount bigint,
  p_currency char(3), p_quote_id uuid, p_reverses uuid
) returns ledger.transactions
language plpgsql immutable set search_path = '' as $$
begin
  if p_existing.transaction_type <> p_type
     or p_existing.primary_amount_minor <> p_amount
     or p_existing.primary_currency <> p_currency
     or p_existing.quote_id is distinct from p_quote_id
     or p_existing.reverses_transaction_id is distinct from p_reverses then
    raise exception 'idempotency_conflict: key already used for a different request' using errcode = 'P0001';
  end if;
  return p_existing;
end;
$$;
revoke all on function ledger.assert_same_request(ledger.transactions, public.transaction_type, bigint, char, uuid, uuid) from public;

-- ---------------------------------------------------------------------------
-- The posting function. The ONLY way to create ledger entries.
--   p_entries: [{"account_id": uuid, "direction": "debit"|"credit", "amount_minor": int}, ...]
-- Not exposed through the API (ledger schema); called by the operation wrappers below.
-- ---------------------------------------------------------------------------
create or replace function ledger.post_transaction(
  p_user_id            uuid,
  p_idempotency_key    text,
  p_type               public.transaction_type,
  p_mode               public.money_mode,
  p_description_key    text,
  p_description_params jsonb,
  p_primary_amount     bigint,
  p_primary_currency   char(3),
  p_entries            jsonb,
  p_quote_id           uuid default null,
  p_reverses           uuid default null,
  p_actor_id           uuid default null
) returns ledger.transactions
language plpgsql security definer set search_path = '' as $$
declare
  v_existing   ledger.transactions;
  v_tx         ledger.transactions;
  v_live       boolean;
  v_rate_limit int;
  v_recent     int;
  v_bad        record;
  v_account_ids uuid[];
begin
  -- 1. Idempotency: the same key returns the original journal, never a second one.
  select * into v_existing from ledger.transactions t
  where t.user_id is not distinct from p_user_id and t.idempotency_key = p_idempotency_key;
  if found then
    return ledger.assert_same_request(v_existing, p_type, p_primary_amount, p_primary_currency, p_quote_id, p_reverses);
  end if;

  -- 2. Live money stays locked until licensed partners exist.
  if p_mode = 'live' then
    select coalesce((s.value)::boolean, false) into v_live from public.app_settings s where s.key = 'live_postings_enabled';
    if not coalesce(v_live, false) then
      raise exception 'live_postings_disabled' using errcode = 'P0001';
    end if;
  end if;

  -- 3. Per-user posting cap (abuse and runaway-retry protection).
  if p_user_id is not null and p_type <> 'reversal' then
    select coalesce((s.value)::int, 20) into v_rate_limit from public.app_settings s where s.key = 'posting_rate_limit_per_minute';
    select count(*) into v_recent from ledger.transactions t
    where t.user_id = p_user_id and t.created_at > now() - interval '1 minute';
    if v_recent >= coalesce(v_rate_limit, 20) then
      raise exception 'rate_limited' using errcode = 'P0001';
    end if;
  end if;

  -- 4. Shape of the entries.
  if jsonb_typeof(p_entries) <> 'array' or jsonb_array_length(p_entries) < 2 then
    raise exception 'invalid_entries: at least two entries are required' using errcode = 'P0001';
  end if;

  if to_regclass('pg_temp.posting_lines') is null then
    create temporary table posting_lines (
      account_id uuid, direction ledger.entry_direction, amount_minor bigint,
      currency char(3), account_type ledger.account_type, mode public.money_mode, status ledger.account_status
    ) on commit drop;
  end if;
  truncate pg_temp.posting_lines;

  insert into pg_temp.posting_lines (account_id, direction, amount_minor, currency, account_type, mode, status)
  select (e ->> 'account_id')::uuid,
         (e ->> 'direction')::ledger.entry_direction,
         (e ->> 'amount_minor')::bigint,
         a.currency, a.account_type, a.mode, a.status
  from jsonb_array_elements(p_entries) e
  left join ledger.accounts a on a.id = (e ->> 'account_id')::uuid;

  select * into v_bad from pg_temp.posting_lines l
  where l.currency is null or l.amount_minor is null or l.amount_minor <= 0 or l.direction is null
  limit 1;
  if found then
    raise exception 'invalid_entries: unknown account or non-positive amount' using errcode = 'P0001';
  end if;

  if exists (select 1 from pg_temp.posting_lines l where l.mode <> p_mode) then
    raise exception 'mode_mismatch: demo and live accounts cannot share a journal' using errcode = 'P0001';
  end if;

  if exists (select 1 from pg_temp.posting_lines l where l.status <> 'active') then
    raise exception 'account_not_active' using errcode = 'P0001';
  end if;

  -- 5. Balanced per currency.
  if exists (
    select 1 from pg_temp.posting_lines l
    group by l.currency
    having sum(case when l.direction = 'debit' then l.amount_minor else 0 end)
        <> sum(case when l.direction = 'credit' then l.amount_minor else 0 end)
  ) then
    raise exception 'unbalanced_journal' using errcode = 'P0001';
  end if;

  if not exists (select 1 from pg_temp.posting_lines l where l.currency = p_primary_currency) then
    raise exception 'invalid_primary_currency' using errcode = 'P0001';
  end if;

  -- 6. Lock balance rows in a fixed order so concurrent postings never deadlock.
  select array_agg(distinct l.account_id order by l.account_id) into v_account_ids from pg_temp.posting_lines l;
  perform 1 from ledger.account_balances b where b.account_id = any (v_account_ids)
  order by b.account_id for update;

  -- 7. Write the journal and its entries.
  insert into ledger.transactions (
    reference, user_id, transaction_type, status, posting_status, mode,
    description_key, description_params, primary_amount_minor, primary_currency,
    idempotency_key, reverses_transaction_id, quote_id, created_by, completed_at
  ) values (
    ledger.new_reference(), p_user_id, p_type, 'successful', 'posted', p_mode,
    p_description_key, coalesce(p_description_params, '{}'::jsonb), p_primary_amount, p_primary_currency,
    p_idempotency_key, p_reverses, p_quote_id, coalesce(p_actor_id, p_user_id), now()
  ) returning * into v_tx;

  insert into ledger.entries (transaction_id, account_id, direction, amount_minor, currency)
  select v_tx.id, l.account_id, l.direction, l.amount_minor, l.currency from pg_temp.posting_lines l;

  -- 8. Move the balance projection.
  update ledger.account_balances b
  set balance_minor = b.balance_minor + d.delta,
      version = b.version + 1,
      updated_at = now()
  from (
    select l.account_id,
           sum(case when l.direction = 'credit' then l.amount_minor else -l.amount_minor end) as delta
    from pg_temp.posting_lines l group by l.account_id
  ) d
  where b.account_id = d.account_id;

  -- 9. Customer wallets can never go below zero.
  if exists (
    select 1 from ledger.account_balances b
    join ledger.accounts a on a.id = b.account_id
    where b.account_id = any (v_account_ids) and a.account_type = 'customer_wallet' and b.balance_minor < 0
  ) then
    raise exception 'insufficient_funds' using errcode = 'P0001';
  end if;

  perform private.write_audit(
    'ledger.posted', 'transaction', v_tx.id::text,
    jsonb_build_object('reference', v_tx.reference, 'type', p_type, 'mode', p_mode,
                       'amount_minor', p_primary_amount, 'currency', p_primary_currency),
    coalesce(p_actor_id, p_user_id), case when p_actor_id is null then 'customer' else 'staff' end
  );

  return v_tx;
exception
  when unique_violation then
    -- A concurrent call with the same idempotency key committed first: return that journal.
    select * into v_existing from ledger.transactions t
    where t.user_id is not distinct from p_user_id and t.idempotency_key = p_idempotency_key;
    if found then
      return ledger.assert_same_request(v_existing, p_type, p_primary_amount, p_primary_currency, p_quote_id, p_reverses);
    end if;
    raise;
end;
$$;
revoke all on function ledger.post_transaction(uuid, text, public.transaction_type, public.money_mode, text, jsonb, bigint, char, jsonb, uuid, uuid, uuid) from public;

-- ---------------------------------------------------------------------------
-- Integrity check: projection vs. sum of entries. Run nightly.
-- ---------------------------------------------------------------------------
create or replace function ledger.find_balance_mismatches()
returns table (account_id uuid, projected_minor bigint, ledger_minor bigint)
language sql stable security definer set search_path = '' as $$
  select b.account_id, b.balance_minor,
         coalesce(sum(case when e.direction = 'credit' then e.amount_minor else -e.amount_minor end), 0)::bigint
  from ledger.account_balances b
  left join ledger.entries e on e.account_id = b.account_id
  group by b.account_id, b.balance_minor
  having b.balance_minor <> coalesce(sum(case when e.direction = 'credit' then e.amount_minor else -e.amount_minor end), 0);
$$;

create or replace function ledger.find_unbalanced_journals()
returns table (transaction_id uuid, currency char(3), debits bigint, credits bigint)
language sql stable security definer set search_path = '' as $$
  select e.transaction_id, e.currency,
         sum(case when e.direction = 'debit' then e.amount_minor else 0 end)::bigint,
         sum(case when e.direction = 'credit' then e.amount_minor else 0 end)::bigint
  from ledger.entries e
  group by e.transaction_id, e.currency
  having sum(case when e.direction = 'debit' then e.amount_minor else 0 end)
      <> sum(case when e.direction = 'credit' then e.amount_minor else 0 end);
$$;
revoke all on function ledger.find_balance_mismatches(), ledger.find_unbalanced_journals() from public;
