-- Amana · Phase 1 · Money operations and read functions
--
-- Who may call what:
--   service_role  : wallet opening, demo deposits, quotes, exchanges. The Next.js server calls these
--                   after checking the session, passing the verified user id.
--   authenticated : read functions (always scoped to auth.uid()) and staff operations that check
--                   role + MFA inside the database (reversals, rates, fees, settings).
-- Every function is SECURITY DEFINER with an empty search_path.

create type public.posted_transaction as (
  transaction_id       uuid,
  reference            text,
  transaction_type     public.transaction_type,
  status               public.transaction_status,
  mode                 public.money_mode,
  primary_amount_minor bigint,
  primary_currency     char(3),
  created_at           timestamptz
);

create or replace function private.summarise(t ledger.transactions)
returns public.posted_transaction language sql immutable set search_path = '' as $$
  select row(t.id, t.reference, t.transaction_type, t.status, t.mode,
             t.primary_amount_minor, t.primary_currency, t.created_at)::public.posted_transaction;
$$;

create or replace function private.customer_account(p_user_id uuid, p_currency char(3), p_mode public.money_mode)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v_id uuid;
begin
  select a.id into v_id
  from public.wallets w join ledger.accounts a on a.wallet_id = w.id
  where w.user_id = p_user_id and w.currency = p_currency and w.mode = p_mode and w.status = 'active';
  if v_id is null then
    raise exception 'wallet_not_found: % %', p_currency, p_mode using errcode = 'P0001';
  end if;
  return v_id;
end;
$$;

create or replace function private.system_account(p_type ledger.account_type, p_currency char(3), p_mode public.money_mode)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v_id uuid;
begin
  select a.id into v_id from ledger.accounts a
  where a.wallet_id is null and a.account_type = p_type and a.currency = p_currency and a.mode = p_mode;
  if v_id is null then
    raise exception 'system_account_missing: % % %', p_type, p_currency, p_mode using errcode = 'P0001';
  end if;
  return v_id;
end;
$$;

create or replace function private.check_limits(p_user_id uuid, p_currency char(3), p_amount bigint, p_tier text default 'demo')
returns void language plpgsql stable security definer set search_path = '' as $$
declare
  v_limit public.transaction_limits;
  v_today bigint;
  v_month bigint;
begin
  select * into v_limit from public.transaction_limits l where l.tier = p_tier and l.currency = p_currency;
  if not found then
    raise exception 'limits_not_configured: % %', p_tier, p_currency using errcode = 'P0001';
  end if;
  if p_amount > v_limit.per_transaction_max_minor then
    raise exception 'limit_exceeded: per_transaction' using errcode = 'P0001';
  end if;
  select coalesce(sum(t.primary_amount_minor) filter (where t.created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'), 0),
         coalesce(sum(t.primary_amount_minor), 0)
    into v_today, v_month
  from ledger.transactions t
  where t.user_id = p_user_id and t.primary_currency = p_currency and t.status = 'successful'
    and t.transaction_type in ('deposit', 'exchange', 'card_payment', 'withdrawal')
    and t.created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc';
  if v_today + p_amount > v_limit.daily_max_minor then
    raise exception 'limit_exceeded: daily' using errcode = 'P0001';
  end if;
  if v_month + p_amount > v_limit.monthly_max_minor then
    raise exception 'limit_exceeded: monthly' using errcode = 'P0001';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Wallets: opened only after the email address is confirmed.
-- ---------------------------------------------------------------------------
create or replace function public.open_demo_wallets(p_user_id uuid)
returns setof public.wallets
language plpgsql security definer set search_path = '' as $$
declare
  v_confirmed timestamptz;
  v_currency char(3);
  v_wallet uuid;
  v_account uuid;
begin
  select u.email_confirmed_at into v_confirmed from auth.users u where u.id = p_user_id;
  if v_confirmed is null then
    raise exception 'email_not_confirmed' using errcode = 'P0001';
  end if;

  foreach v_currency in array array['NGN', 'SAR']::char(3)[] loop
    insert into public.wallets (user_id, currency, mode) values (p_user_id, v_currency, 'demo')
    on conflict (user_id, currency, mode) do nothing
    returning id into v_wallet;

    if v_wallet is not null then
      insert into ledger.accounts (wallet_id, account_type, currency, mode)
      values (v_wallet, 'customer_wallet', v_currency, 'demo') returning id into v_account;
      insert into ledger.account_balances (account_id) values (v_account);
      perform private.write_audit('wallet.opened', 'wallet', v_wallet::text,
        jsonb_build_object('currency', v_currency, 'mode', 'demo'), p_user_id, 'customer');
    end if;
  end loop;

  return query select w.* from public.wallets w where w.user_id = p_user_id and w.mode = 'demo' order by w.currency;
end;
$$;

-- ---------------------------------------------------------------------------
-- Demo deposit: simulated funds from the demo funding account. Never real money.
-- ---------------------------------------------------------------------------
create or replace function public.post_demo_deposit(
  p_user_id uuid, p_currency char(3), p_amount_minor bigint, p_idempotency_key text
) returns public.posted_transaction
language plpgsql security definer set search_path = '' as $$
declare
  v_tx ledger.transactions;
begin
  if p_amount_minor is null or p_amount_minor <= 0 then
    raise exception 'invalid_amount' using errcode = 'P0001';
  end if;
  if not exists (select 1 from ledger.transactions t where t.user_id = p_user_id and t.idempotency_key = p_idempotency_key) then
    perform private.check_limits(p_user_id, p_currency, p_amount_minor);
  end if;

  v_tx := ledger.post_transaction(
    p_user_id, p_idempotency_key, 'deposit', 'demo',
    'transactions.description.demoDeposit', jsonb_build_object('currency', p_currency),
    p_amount_minor, p_currency,
    jsonb_build_array(
      jsonb_build_object('account_id', private.system_account('demo_funding', p_currency, 'demo'), 'direction', 'debit', 'amount_minor', p_amount_minor),
      jsonb_build_object('account_id', private.customer_account(p_user_id, p_currency, 'demo'), 'direction', 'credit', 'amount_minor', p_amount_minor)
    )
  );
  return private.summarise(v_tx);
end;
$$;

-- ---------------------------------------------------------------------------
-- Exchange quotes: computed in the database from configured demo rates.
--   fee_minor         = fixed_minor + floor(source * percent_bps / 10000)
--   destination_minor = floor(source * rate * 10^(quote_exp - base_exp))
-- The customer is debited source + fee. Rounding is always down, to the minor unit.
-- ---------------------------------------------------------------------------
create or replace function public.create_exchange_quote(
  p_user_id uuid, p_base char(3), p_quote char(3), p_source_amount_minor bigint
) returns public.exchange_quotes
language plpgsql security definer set search_path = '' as $$
declare
  v_rate public.exchange_rates;
  v_fixed bigint := 0;
  v_bps integer := 0;
  v_fee bigint;
  v_dest bigint;
  v_base_exp smallint;
  v_quote_exp smallint;
  v_ttl integer;
  v_quote public.exchange_quotes;
begin
  if p_source_amount_minor is null or p_source_amount_minor <= 0 then
    raise exception 'invalid_amount' using errcode = 'P0001';
  end if;
  perform private.customer_account(p_user_id, p_base, 'demo');
  perform private.customer_account(p_user_id, p_quote, 'demo');

  select * into v_rate from public.exchange_rates r
  where r.base_currency = p_base and r.quote_currency = p_quote and r.effective_at <= now()
  order by r.effective_at desc, r.created_at desc limit 1;
  if not found then
    raise exception 'rate_unavailable' using errcode = 'P0001';
  end if;

  select f.fixed_minor, f.percent_bps into v_fixed, v_bps from public.fee_schedules f
  where f.base_currency = p_base and f.quote_currency = p_quote and f.effective_at <= now()
  order by f.effective_at desc, f.created_at desc limit 1;
  v_fixed := coalesce(v_fixed, 0);
  v_bps := coalesce(v_bps, 0);

  select c.minor_unit into v_base_exp from public.currencies c where c.code = p_base;
  select c.minor_unit into v_quote_exp from public.currencies c where c.code = p_quote;

  v_fee := v_fixed + (p_source_amount_minor * v_bps) / 10000;
  v_dest := floor(p_source_amount_minor::numeric * v_rate.rate * power(10::numeric, v_quote_exp - v_base_exp))::bigint;
  if v_dest <= 0 then
    raise exception 'amount_too_small' using errcode = 'P0001';
  end if;

  perform private.check_limits(p_user_id, p_base, p_source_amount_minor + v_fee);

  select coalesce((s.value)::int, 60) into v_ttl from public.app_settings s where s.key = 'quote_ttl_seconds';

  insert into public.exchange_quotes (
    user_id, base_currency, quote_currency, source_amount_minor, fee_minor, total_debit_minor,
    rate, rate_id, destination_amount_minor, mode, expires_at
  ) values (
    p_user_id, p_base, p_quote, p_source_amount_minor, v_fee, p_source_amount_minor + v_fee,
    v_rate.rate, v_rate.id, v_dest, 'demo', now() + make_interval(secs => coalesce(v_ttl, 60))
  ) returning * into v_quote;
  return v_quote;
end;
$$;

create or replace function public.execute_exchange(
  p_user_id uuid, p_quote_id uuid, p_idempotency_key text
) returns public.posted_transaction
language plpgsql security definer set search_path = '' as $$
declare
  v_quote public.exchange_quotes;
  v_existing ledger.transactions;
  v_tx ledger.transactions;
begin
  select * into v_existing from ledger.transactions t
  where t.user_id = p_user_id and t.idempotency_key = p_idempotency_key;
  if found then
    if v_existing.quote_id is distinct from p_quote_id then
      raise exception 'idempotency_conflict: key already used for a different request' using errcode = 'P0001';
    end if;
    return private.summarise(v_existing);
  end if;

  select * into v_quote from public.exchange_quotes q where q.id = p_quote_id for update;
  if not found or v_quote.user_id <> p_user_id then
    raise exception 'quote_not_found' using errcode = 'P0001';
  end if;
  if v_quote.consumed_at is not null then
    raise exception 'quote_already_used' using errcode = 'P0001';
  end if;
  if v_quote.expires_at <= now() then
    raise exception 'quote_expired' using errcode = 'P0001';
  end if;

  v_tx := ledger.post_transaction(
    p_user_id, p_idempotency_key, 'exchange', v_quote.mode,
    'transactions.description.exchange',
    jsonb_build_object('from', v_quote.base_currency, 'to', v_quote.quote_currency,
                       'destination_amount_minor', v_quote.destination_amount_minor,
                       'fee_minor', v_quote.fee_minor, 'rate', v_quote.rate::text),
    v_quote.total_debit_minor, v_quote.base_currency,
    (
      select jsonb_agg(line) from (
        select jsonb_build_object('account_id', private.customer_account(p_user_id, v_quote.base_currency, v_quote.mode),
                                  'direction', 'debit', 'amount_minor', v_quote.total_debit_minor) as line
        union all
        select jsonb_build_object('account_id', private.system_account('fx_position', v_quote.base_currency, v_quote.mode),
                                  'direction', 'credit', 'amount_minor', v_quote.source_amount_minor)
        union all
        select jsonb_build_object('account_id', private.system_account('fee_revenue', v_quote.base_currency, v_quote.mode),
                                  'direction', 'credit', 'amount_minor', v_quote.fee_minor)
        where v_quote.fee_minor > 0
        union all
        select jsonb_build_object('account_id', private.system_account('fx_position', v_quote.quote_currency, v_quote.mode),
                                  'direction', 'debit', 'amount_minor', v_quote.destination_amount_minor)
        union all
        select jsonb_build_object('account_id', private.customer_account(p_user_id, v_quote.quote_currency, v_quote.mode),
                                  'direction', 'credit', 'amount_minor', v_quote.destination_amount_minor)
      ) lines
    ),
    p_quote_id
  );

  update public.exchange_quotes set consumed_at = now(), transaction_id = v_tx.id where id = p_quote_id;
  return private.summarise(v_tx);
end;
$$;

-- ---------------------------------------------------------------------------
-- Reversal: staff only (operations admin or super admin, MFA session), with a reason.
-- Posts a mirror journal; never edits the original entries.
-- ---------------------------------------------------------------------------
create or replace function public.reverse_transaction(
  p_transaction_id uuid, p_reason text, p_idempotency_key text
) returns public.posted_transaction
language plpgsql security definer set search_path = '' as $$
declare
  v_orig ledger.transactions;
  v_tx ledger.transactions;
begin
  if not private.is_operations() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_reason is null or char_length(trim(p_reason)) < 10 then
    raise exception 'reason_required: at least 10 characters' using errcode = 'P0001';
  end if;

  select * into v_orig from ledger.transactions t where t.id = p_transaction_id for update;
  if not found then
    raise exception 'transaction_not_found' using errcode = 'P0001';
  end if;
  if v_orig.transaction_type = 'reversal' then
    raise exception 'cannot_reverse_a_reversal' using errcode = 'P0001';
  end if;
  if v_orig.status <> 'successful' or v_orig.posting_status <> 'posted' then
    raise exception 'not_reversible: status %', v_orig.status using errcode = 'P0001';
  end if;

  v_tx := ledger.post_transaction(
    v_orig.user_id, p_idempotency_key, 'reversal', v_orig.mode,
    'transactions.description.reversal', jsonb_build_object('original_reference', v_orig.reference),
    v_orig.primary_amount_minor, v_orig.primary_currency,
    (select jsonb_agg(jsonb_build_object(
        'account_id', e.account_id,
        'direction', case when e.direction = 'debit' then 'credit' else 'debit' end,
        'amount_minor', e.amount_minor))
     from ledger.entries e where e.transaction_id = v_orig.id),
    null, v_orig.id, auth.uid()
  );

  update ledger.transactions set status = 'reversed' where id = v_orig.id;
  perform private.write_audit('ledger.reversed', 'transaction', v_orig.id::text,
    jsonb_build_object('reversal_id', v_tx.id, 'reason', p_reason));
  return private.summarise(v_tx);
end;
$$;

-- ---------------------------------------------------------------------------
-- Staff configuration (MFA session + role, audited)
-- ---------------------------------------------------------------------------
create or replace function public.set_demo_exchange_rate(p_base char(3), p_quote char(3), p_rate numeric)
returns public.exchange_rates
language plpgsql security definer set search_path = '' as $$
declare v_row public.exchange_rates;
begin
  if not private.is_operations() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.exchange_rates (base_currency, quote_currency, rate, source, set_by)
  values (p_base, p_quote, p_rate, 'demo_manual', auth.uid()) returning * into v_row;
  perform private.write_audit('fx.rate_set', 'exchange_rate', v_row.id::text,
    jsonb_build_object('pair', p_base || '/' || p_quote, 'rate', p_rate::text));
  return v_row;
end;
$$;

create or replace function public.set_fee_schedule(p_base char(3), p_quote char(3), p_fixed_minor bigint, p_percent_bps integer)
returns public.fee_schedules
language plpgsql security definer set search_path = '' as $$
declare v_row public.fee_schedules;
begin
  if not private.is_operations() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.fee_schedules (base_currency, quote_currency, fixed_minor, percent_bps, created_by)
  values (p_base, p_quote, p_fixed_minor, p_percent_bps, auth.uid()) returning * into v_row;
  perform private.write_audit('fx.fee_set', 'fee_schedule', v_row.id::text,
    jsonb_build_object('pair', p_base || '/' || p_quote, 'fixed_minor', p_fixed_minor, 'percent_bps', p_percent_bps));
  return v_row;
end;
$$;

create or replace function public.set_app_setting(p_key text, p_value jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_old jsonb;
begin
  if not private.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select s.value into v_old from public.app_settings s where s.key = p_key;
  if not found then
    raise exception 'unknown_setting' using errcode = 'P0001';
  end if;
  update public.app_settings set value = p_value, updated_at = now(), updated_by = auth.uid() where key = p_key;
  perform private.write_audit('settings.changed', 'app_setting', p_key,
    jsonb_build_object('before', v_old, 'after', p_value));
end;
$$;

-- ---------------------------------------------------------------------------
-- Customer read functions (always scoped to the caller)
-- ---------------------------------------------------------------------------
create or replace function public.get_my_wallets()
returns table (wallet_id uuid, currency char(3), status public.wallet_status, mode public.money_mode, balance_minor bigint)
language sql stable security definer set search_path = '' as $$
  select w.id, w.currency, w.status, w.mode, b.balance_minor
  from public.wallets w
  join ledger.accounts a on a.wallet_id = w.id
  join ledger.account_balances b on b.account_id = a.id
  where w.user_id = auth.uid()
  order by w.currency;
$$;

create or replace function public.get_my_transactions(p_limit integer default 20, p_before timestamptz default null)
returns table (
  transaction_id uuid, reference text, transaction_type public.transaction_type,
  status public.transaction_status, mode public.money_mode,
  description_key text, description_params jsonb,
  primary_amount_minor bigint, primary_currency char(3),
  movements jsonb, created_at timestamptz, completed_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select t.id, t.reference, t.transaction_type, t.status, t.mode,
         t.description_key, t.description_params, t.primary_amount_minor, t.primary_currency,
         (select jsonb_agg(jsonb_build_object('currency', m.currency, 'net_minor', m.net) order by m.currency)
          from (
            select e.currency,
                   sum(case when e.direction = 'credit' then e.amount_minor else -e.amount_minor end) as net
            from ledger.entries e
            join ledger.accounts a on a.id = e.account_id
            join public.wallets w on w.id = a.wallet_id
            where e.transaction_id = t.id and w.user_id = auth.uid()
            group by e.currency
          ) m),
         t.created_at, t.completed_at
  from ledger.transactions t
  where t.user_id = auth.uid()
    and (p_before is null or t.created_at < p_before)
  order by t.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 100);
$$;

create or replace function public.get_my_transaction(p_transaction_id uuid)
returns table (
  transaction_id uuid, reference text, transaction_type public.transaction_type,
  status public.transaction_status, mode public.money_mode,
  description_key text, description_params jsonb,
  primary_amount_minor bigint, primary_currency char(3),
  movements jsonb, created_at timestamptz, completed_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select t.id, t.reference, t.transaction_type, t.status, t.mode,
         t.description_key, t.description_params, t.primary_amount_minor, t.primary_currency,
         (select jsonb_agg(jsonb_build_object('currency', m.currency, 'net_minor', m.net) order by m.currency)
          from (
            select e.currency,
                   sum(case when e.direction = 'credit' then e.amount_minor else -e.amount_minor end) as net
            from ledger.entries e
            join ledger.accounts a on a.id = e.account_id
            join public.wallets w on w.id = a.wallet_id
            where e.transaction_id = t.id and w.user_id = auth.uid()
            group by e.currency
          ) m),
         t.created_at, t.completed_at
  from ledger.transactions t
  where t.id = p_transaction_id and t.user_id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- Privileges for functions
-- ---------------------------------------------------------------------------
revoke all on function private.summarise(ledger.transactions) from public;
revoke all on function private.customer_account(uuid, char, public.money_mode) from public;
revoke all on function private.system_account(ledger.account_type, char, public.money_mode) from public;
revoke all on function private.check_limits(uuid, char, bigint, text) from public;

-- Server-only (service_role) operations
revoke all on function public.open_demo_wallets(uuid) from public, anon, authenticated;
revoke all on function public.post_demo_deposit(uuid, char, bigint, text) from public, anon, authenticated;
revoke all on function public.create_exchange_quote(uuid, char, char, bigint) from public, anon, authenticated;
revoke all on function public.execute_exchange(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.open_demo_wallets(uuid) to service_role;
grant execute on function public.post_demo_deposit(uuid, char, bigint, text) to service_role;
grant execute on function public.create_exchange_quote(uuid, char, char, bigint) to service_role;
grant execute on function public.execute_exchange(uuid, uuid, text) to service_role;

-- Signed-in callers (each checks auth.uid(), role and MFA inside)
revoke all on function public.reverse_transaction(uuid, text, text) from public, anon;
revoke all on function public.set_demo_exchange_rate(char, char, numeric) from public, anon;
revoke all on function public.set_fee_schedule(char, char, bigint, integer) from public, anon;
revoke all on function public.set_app_setting(text, jsonb) from public, anon;
revoke all on function public.get_my_wallets() from public, anon;
revoke all on function public.get_my_transactions(integer, timestamptz) from public, anon;
revoke all on function public.get_my_transaction(uuid) from public, anon;
grant execute on function public.reverse_transaction(uuid, text, text) to authenticated;
grant execute on function public.set_demo_exchange_rate(char, char, numeric) to authenticated;
grant execute on function public.set_fee_schedule(char, char, bigint, integer) to authenticated;
grant execute on function public.set_app_setting(text, jsonb) to authenticated;
grant execute on function public.get_my_wallets() to authenticated;
grant execute on function public.get_my_transactions(integer, timestamptz) to authenticated;
grant execute on function public.get_my_transaction(uuid) to authenticated;
