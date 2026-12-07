-- Who can see and use exchange quotes. The review screen reads quotes through RLS.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-1111-4111-8111-111111111111', 'amina@example.test', now()),
  ('22222222-2222-4222-8222-222222222222', 'bola@example.test', now());

set local role service_role;
select public.open_demo_wallets('11111111-1111-4111-8111-111111111111');
select public.open_demo_wallets('22222222-2222-4222-8222-222222222222');
select public.post_demo_deposit('11111111-1111-4111-8111-111111111111', 'NGN', 50000000, 'xaccess-dep-0001');
create temporary table q on commit drop as
  select * from public.create_exchange_quote('11111111-1111-4111-8111-111111111111', 'NGN', 'SAR', 10000000);
grant select on q to authenticated, service_role;
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "aal": "aal1"}';
select is((select count(*) from public.exchange_quotes where id = (select id from q)), 1::bigint, 'Amina can read her quote');
select is((select destination_amount_minor from public.exchange_quotes where id = (select id from q)), 25000::bigint,
  'the quote she reads holds the database amounts (SAR 250.00 for ₦100,000)');
select throws_ok($$select public.create_exchange_quote('11111111-1111-4111-8111-111111111111', 'NGN', 'SAR', 100)$$,
  '42501', null, 'customers cannot create quotes directly; only the server can');
select throws_ok($$select public.execute_exchange('11111111-1111-4111-8111-111111111111', (select id from q), 'xaccess-try-0001')$$,
  '42501', null, 'customers cannot execute exchanges directly');
select throws_ok($$update public.exchange_quotes set rate = 1 where id = (select id from q)$$,
  '42501', null, 'customers cannot change a quote');
select throws_ok($$insert into public.exchange_quotes (user_id, base_currency, quote_currency, source_amount_minor, fee_minor,
  total_debit_minor, rate, rate_id, destination_amount_minor, expires_at)
  select user_id, base_currency, quote_currency, 1, 0, 1, rate, rate_id, 1, now() + interval '1 hour' from q$$,
  '42501', null, 'customers cannot write quotes');

set local request.jwt.claims = '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated", "aal": "aal1"}';
select is((select count(*) from public.exchange_quotes where id = (select id from q)), 0::bigint, 'Bola cannot see Amina''s quote');
reset role;

set local role service_role;
select public.execute_exchange('11111111-1111-4111-8111-111111111111', (select id from q), 'xaccess-fx-0001');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "aal": "aal1"}';
select isnt((select transaction_id from public.exchange_quotes where id = (select id from q)), null,
  'a used quote points at its transaction, so the review page can show the receipt');
select is((select params ->> 'to' from public.notifications where title_key = 'notifications.exchange.title'), 'SAR',
  'the exchange notification carries the currencies');
select is((select balance_minor from public.get_my_wallets() where currency = 'SAR'), 25000::bigint, 'riyal arrived');

select * from finish();
rollback;
