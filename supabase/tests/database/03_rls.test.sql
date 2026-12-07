-- Customer isolation: each user sees and changes only what is theirs.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-1111-4111-8111-111111111111', 'amina@example.test', now()),
  ('22222222-2222-4222-8222-222222222222', 'bola@example.test', now());

set local role service_role;
select public.open_demo_wallets('11111111-1111-4111-8111-111111111111');
select public.open_demo_wallets('22222222-2222-4222-8222-222222222222');
select public.post_demo_deposit('11111111-1111-4111-8111-111111111111', 'NGN', 1000000, 'rls-deposit-a-01');
select public.post_demo_deposit('22222222-2222-4222-8222-222222222222', 'NGN', 2000000, 'rls-deposit-b-01');
reset role;

create temporary table other_tx on commit drop as
  select id from ledger.transactions where idempotency_key = 'rls-deposit-b-01';
grant select on other_tx to authenticated, anon;

-- Signed in as Amina -----------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "aal": "aal1"}';

select is((select count(*) from public.get_my_wallets()), 2::bigint, 'Amina sees her two wallets');
select is((select balance_minor from public.get_my_wallets() where currency = 'NGN'), 1000000::bigint,
  'Amina sees her own NGN balance, not Bola''s');
select is((select count(*) from public.get_my_transactions()), 1::bigint, 'Amina sees only her own transaction');
select is((select count(*) from public.get_my_transaction((select id from other_tx))), 0::bigint,
  'Amina cannot open Bola''s transaction by id');
select is((select (movements -> 0 ->> 'net_minor')::bigint from public.get_my_transactions()), 1000000::bigint,
  'transaction history shows the net movement on Amina''s own wallet');

select is((select count(*) from public.profiles), 1::bigint, 'Amina sees only her own profile');
select is((select count(*) from public.wallets), 2::bigint, 'Amina sees only her own wallets');
select is((select count(*) from public.audit_logs), 0::bigint, 'customers cannot read the audit log');

select throws_ok($$select count(*) from ledger.entries$$, '42501', null, 'the ledger schema is not readable');
select throws_ok($$select public.post_demo_deposit('11111111-1111-4111-8111-111111111111', 'NGN', 100, 'self-deposit-01')$$,
  '42501', null, 'customers cannot call the deposit function');
select throws_ok($$insert into public.wallets (user_id, currency) values ('11111111-1111-4111-8111-111111111111', 'NGN')$$,
  '42501', null, 'customers cannot create wallets directly');

select lives_ok($$update public.profiles set preferred_language = 'ha' where id = '11111111-1111-4111-8111-111111111111'$$,
  'Amina can change her language');
select is((select preferred_language::text from public.profiles), 'ha', 'the language change is saved');
select throws_ok($$update public.profiles set onboarding_status = 'completed' where id = '11111111-1111-4111-8111-111111111111'$$,
  '42501', null, 'Amina cannot mark her own onboarding complete');
select lives_ok($$update public.profiles set full_name = 'Changed' where id = '22222222-2222-4222-8222-222222222222'$$,
  'an update aimed at Bola''s profile runs but matches no rows');

select lives_ok($$insert into public.support_tickets (user_id, category, subject, description)
  values ('11111111-1111-4111-8111-111111111111', 'general', 'Card delivery', 'When will my card arrive?')$$,
  'Amina can open a support ticket');
select throws_ok($$insert into public.support_tickets (user_id, category, subject, description)
  values ('22222222-2222-4222-8222-222222222222', 'general', 'Spoofed', 'Opening a ticket as someone else')$$,
  '42501', null, 'Amina cannot open a ticket as Bola');
select throws_ok($$insert into public.support_tickets (user_id, category, subject, description, related_transaction_id)
  values ('11111111-1111-4111-8111-111111111111', 'transaction_issue', 'Not mine', 'Points at another customer''s transaction', (select id from other_tx))$$,
  '42501', null, 'a ticket cannot reference another customer''s transaction');

reset role;
select is((select full_name from public.profiles where id = '22222222-2222-4222-8222-222222222222'), null,
  'Bola''s profile was not changed by Amina');

-- Not signed in -------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role": "anon"}';
select throws_ok($$select count(*) from public.profiles$$, '42501', null, 'anonymous visitors cannot read profiles');

select * from finish();
rollback;
