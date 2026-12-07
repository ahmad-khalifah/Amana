-- Transaction history filters, pagination and notifications.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-1111-4111-8111-111111111111', 'amina@example.test', now()),
  ('22222222-2222-4222-8222-222222222222', 'bola@example.test', now());

set local role service_role;
select public.open_demo_wallets('11111111-1111-4111-8111-111111111111');
select public.open_demo_wallets('22222222-2222-4222-8222-222222222222');
select public.post_demo_deposit('11111111-1111-4111-8111-111111111111', 'NGN', 50000000, 'activity-dep-0001');
select public.post_demo_deposit('11111111-1111-4111-8111-111111111111', 'NGN', 2500000, 'activity-dep-0002');
select public.post_demo_deposit('22222222-2222-4222-8222-222222222222', 'NGN', 1000000, 'activity-dep-b001');
create temporary table q on commit drop as
  select * from public.create_exchange_quote('11111111-1111-4111-8111-111111111111', 'NGN', 'SAR', 10000000);
grant select on q to service_role;
select public.execute_exchange('11111111-1111-4111-8111-111111111111', (select id from q), 'activity-fx-0001');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "aal": "aal1"}';

select is((select count(*) from public.list_my_transactions()), 3::bigint, 'Amina sees her three transactions');
select is((select count(*) from public.list_my_transactions(p_type => 'deposit')), 2::bigint, 'filter by type: deposits');
select is((select count(*) from public.list_my_transactions(p_type => 'exchange')), 1::bigint, 'filter by type: exchanges');
select is((select count(*) from public.list_my_transactions(p_currency => 'SAR')), 1::bigint,
  'filter by currency: only the exchange touched the riyal wallet');
select is((select count(*) from public.list_my_transactions(p_currency => 'NGN')), 3::bigint, 'filter by currency: naira');

create temporary table page1 on commit drop as select * from public.list_my_transactions(p_limit => 2);
select is((select count(*) from page1), 2::bigint, 'the first page holds two rows');
select is(
  (select count(*) from public.list_my_transactions(
     p_limit => 2,
     p_before => (select created_at from page1 order by created_at, transaction_id limit 1),
     p_before_id => (select transaction_id from page1 order by created_at, transaction_id limit 1))),
  1::bigint, 'the next page holds the remaining row, even when timestamps are equal');
select is(
  (select (movements -> 0 ->> 'net_minor') from public.list_my_transactions(p_type => 'exchange') ),
  '-10100000', 'movements report the NGN debit including the fee, as an exact string');

select is((select count(*) from public.notifications), 3::bigint, 'each posting created one notification for Amina');
select is((select count(*) from public.notifications where title_key = 'notifications.exchange.title'), 1::bigint,
  'the exchange notification uses translation keys');
select is((select params ->> 'reference' from public.notifications where title_key = 'notifications.exchange.title'),
  (select reference from public.list_my_transactions(p_type => 'exchange')), 'the notification carries the reference');

select lives_ok($$update public.notifications set read_at = now() where read_at is null$$, 'Amina can mark her notifications read');
select is((select count(*) from public.notifications where read_at is null), 0::bigint, 'all read');
select throws_ok($$update public.notifications set title_key = 'x'$$, '42501', null, 'notification text cannot be changed');

select * from finish();
rollback;
