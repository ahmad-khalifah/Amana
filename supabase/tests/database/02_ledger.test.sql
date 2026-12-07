-- Ledger invariants: balanced postings, idempotency, immutability, overdraft, FX maths, quotes.
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-1111-4111-8111-111111111111', 'amina@example.test', now()),
  ('22222222-2222-4222-8222-222222222222', 'bola@example.test', now()),
  ('33333333-3333-4333-8333-333333333333', 'chidi@example.test', null);

-- Read helpers (run as the table owner)
create function pg_temp.balance(p_user uuid, p_currency char(3)) returns bigint language sql as $$
  select b.balance_minor from public.wallets w
  join ledger.accounts a on a.wallet_id = w.id
  join ledger.account_balances b on b.account_id = a.id
  where w.user_id = p_user and w.currency = p_currency and w.mode = 'demo';
$$;

select is((select count(*) from public.profiles where email like '%@example.test'), 3::bigint,
  'creating an Auth user creates a profile');

-- Wallets ---------------------------------------------------------------------
set local role service_role;
select is((select count(*) from public.open_demo_wallets('11111111-1111-4111-8111-111111111111')), 2::bigint,
  'opening wallets creates NGN and SAR');
select is((select count(*) from public.open_demo_wallets('11111111-1111-4111-8111-111111111111')), 2::bigint,
  'opening wallets twice does not duplicate them');
select lives_ok($$select public.open_demo_wallets('22222222-2222-4222-8222-222222222222')$$,
  'second customer gets wallets');
select throws_like($$select public.open_demo_wallets('33333333-3333-4333-8333-333333333333')$$,
  '%email_not_confirmed%', 'no wallets before the email address is confirmed');

-- Deposits and idempotency -----------------------------------------------------
select lives_ok($$select public.post_demo_deposit('11111111-1111-4111-8111-111111111111', 'NGN', 50000000, 'deposit-key-0001')$$,
  'a demo deposit of NGN 500,000.00 posts');
reset role;
select is(pg_temp.balance('11111111-1111-4111-8111-111111111111', 'NGN'), 50000000::bigint,
  'the NGN balance is 50,000,000 kobo');
select is((select count(*) from ledger.entries e join ledger.transactions t on t.id = e.transaction_id
           where t.idempotency_key = 'deposit-key-0001'), 2::bigint,
  'the deposit produced exactly two entries');

set local role service_role;
select is(
  (select transaction_id from public.post_demo_deposit('11111111-1111-4111-8111-111111111111', 'NGN', 50000000, 'deposit-key-0001')),
  (select transaction_id from public.post_demo_deposit('11111111-1111-4111-8111-111111111111', 'NGN', 50000000, 'deposit-key-0001')),
  'replaying an idempotency key returns the same journal');
reset role;
select is(pg_temp.balance('11111111-1111-4111-8111-111111111111', 'NGN'), 50000000::bigint,
  'replays do not change the balance');
select is((select count(*) from ledger.transactions where idempotency_key = 'deposit-key-0001'), 1::bigint,
  'replays do not create a second journal');

set local role service_role;
select throws_like($$select public.post_demo_deposit('11111111-1111-4111-8111-111111111111', 'NGN', 123, 'deposit-key-0001')$$,
  '%idempotency_conflict%', 'reusing a key for a different amount is rejected');
select throws_like($$select public.post_demo_deposit('11111111-1111-4111-8111-111111111111', 'NGN', 0, 'deposit-key-0002')$$,
  '%invalid_amount%', 'zero amounts are rejected');
select throws_like($$select public.post_demo_deposit('11111111-1111-4111-8111-111111111111', 'NGN', 500000001, 'deposit-key-0003')$$,
  '%limit_exceeded: per_transaction%', 'per-transaction limit is enforced');
reset role;

-- Direct posting rules (as the owner, bypassing the wrappers) ----------------------
select throws_like($$
  select ledger.post_transaction(null, 'unbalanced-0001', 'deposit', 'demo', 'x', '{}', 100, 'NGN',
    jsonb_build_array(
      jsonb_build_object('account_id', (select id from ledger.accounts where account_type = 'demo_funding' and currency = 'NGN'), 'direction', 'debit', 'amount_minor', 100),
      jsonb_build_object('account_id', (select id from ledger.accounts where account_type = 'suspense' and currency = 'NGN'), 'direction', 'credit', 'amount_minor', 99)))
$$, '%unbalanced_journal%', 'an unbalanced journal is rejected');

select throws_like($$
  select ledger.post_transaction(null, 'single-0001', 'deposit', 'demo', 'x', '{}', 100, 'NGN',
    jsonb_build_array(
      jsonb_build_object('account_id', (select id from ledger.accounts where account_type = 'demo_funding' and currency = 'NGN'), 'direction', 'debit', 'amount_minor', 100)))
$$, '%invalid_entries%', 'a journal needs at least two entries');

select throws_like($$
  select ledger.post_transaction(null, 'live-key-0001', 'deposit', 'live', 'x', '{}', 100, 'NGN',
    jsonb_build_array(
      jsonb_build_object('account_id', (select id from ledger.accounts where account_type = 'suspense' and currency = 'NGN'), 'direction', 'debit', 'amount_minor', 100),
      jsonb_build_object('account_id', (select id from ledger.accounts where account_type = 'fee_revenue' and currency = 'NGN'), 'direction', 'credit', 'amount_minor', 100)))
$$, '%live_postings_disabled%', 'live postings are refused while disabled');

-- Immutability ----------------------------------------------------------------
select throws_like($$update ledger.entries set amount_minor = 1$$, '%append_only%', 'ledger entries cannot be updated');
select throws_like($$delete from ledger.entries$$, '%append_only%', 'ledger entries cannot be deleted');
select throws_like($$update ledger.transactions set primary_amount_minor = 1$$, '%immutable_transaction%',
  'a journal''s amount cannot be edited');
select throws_like($$update ledger.transactions set status = 'pending'$$, '%invalid_status_transition%',
  'a successful journal cannot move back to pending');

-- Exchange: NGN 100,000.00 at 0.0025, fee NGN 500.00 + 0.50% -------------------------
set local role service_role;
create temporary table q on commit drop as
  select * from public.create_exchange_quote('11111111-1111-4111-8111-111111111111', 'NGN', 'SAR', 10000000);
reset role;
select is((select fee_minor from q), 100000::bigint, 'fee = 50,000 fixed + 0.50% of 10,000,000 = 100,000 kobo');
select is((select total_debit_minor from q), 10100000::bigint, 'customer is debited amount plus fee');
select is((select destination_amount_minor from q), 25000::bigint, '10,000,000 kobo at 0.0025 = 25,000 halala (SAR 250.00)');

grant select on q to service_role;
set local role service_role;
select lives_ok($$select public.execute_exchange('11111111-1111-4111-8111-111111111111', (select id from q), 'exchange-key-0001')$$,
  'the quote executes');
select throws_like($$select public.execute_exchange('11111111-1111-4111-8111-111111111111', (select id from q), 'exchange-key-0002')$$,
  '%quote_already_used%', 'a quote can only be used once');
reset role;
select is(pg_temp.balance('11111111-1111-4111-8111-111111111111', 'NGN'), 39900000::bigint,
  'NGN balance after exchange: 50,000,000 - 10,100,000');
select is(pg_temp.balance('11111111-1111-4111-8111-111111111111', 'SAR'), 25000::bigint,
  'SAR balance after exchange: 25,000 halala');

-- Expired quotes and overdraft ---------------------------------------------------
set local role service_role;
create temporary table q2 on commit drop as
  select * from public.create_exchange_quote('22222222-2222-4222-8222-222222222222', 'NGN', 'SAR', 10000000);
reset role;
grant select on q2 to service_role;
set local role service_role;
select throws_like($$select public.execute_exchange('22222222-2222-4222-8222-222222222222', (select id from q2), 'exchange-key-0003')$$,
  '%insufficient_funds%', 'an exchange larger than the balance is rejected');
reset role;
update public.exchange_quotes set expires_at = now() - interval '1 second' where id = (select id from q2);
set local role service_role;
select throws_like($$select public.execute_exchange('22222222-2222-4222-8222-222222222222', (select id from q2), 'exchange-key-0004')$$,
  '%quote_expired%', 'an expired quote is rejected');
reset role;

-- Whole-ledger integrity -----------------------------------------------------------
select is((select count(*) from ledger.find_unbalanced_journals()), 0::bigint, 'every journal balances per currency');
select is((select count(*) from ledger.find_balance_mismatches()), 0::bigint, 'balance projection equals the sum of entries');

select * from finish();
rollback;
