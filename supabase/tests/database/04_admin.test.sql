-- Staff permissions: role + MFA enforced in the database, reversals, audit trail.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-1111-4111-8111-111111111111', 'amina@example.test', now()),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'support@example.test', now()),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ops@example.test', now()),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'super@example.test', now());
insert into public.user_roles (user_id, role) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'support_agent'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'operations_admin'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'super_admin');

set local role service_role;
select public.open_demo_wallets('11111111-1111-4111-8111-111111111111');
select public.post_demo_deposit('11111111-1111-4111-8111-111111111111', 'NGN', 1000000, 'admin-deposit-01');
reset role;
create temporary table dep on commit drop as select id from ledger.transactions where idempotency_key = 'admin-deposit-01';
grant select on dep to authenticated;

create function pg_temp.balance() returns bigint language sql as $$
  select b.balance_minor from public.wallets w join ledger.accounts a on a.wallet_id = w.id
  join ledger.account_balances b on b.account_id = a.id
  where w.user_id = '11111111-1111-4111-8111-111111111111' and w.currency = 'NGN';
$$;

-- Support agent ---------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated", "aal": "aal1"}';
select is((select count(*) from public.profiles), 1::bigint, 'a support agent without MFA sees only their own profile');

set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated", "aal": "aal2"}';
select is((select count(*) from public.profiles), 4::bigint, 'with MFA, a support agent sees customer profiles');
select is((select count(*) from public.wallets), 2::bigint, 'with MFA, a support agent sees the customer''s wallet records');
select is((select count(*) from public.audit_logs), 0::bigint, 'support agents cannot read the audit log');
select throws_ok($$select public.set_demo_exchange_rate('NGN', 'SAR', 0.0026)$$, '42501', null,
  'support agents cannot set exchange rates');
select throws_ok($$select public.reverse_transaction((select id from dep), 'Customer reported a duplicate', 'reverse-key-0001')$$,
  '42501', null, 'support agents cannot reverse transactions');

-- Operations admin -------------------------------------------------------------------
set local request.jwt.claims = '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated", "aal": "aal1"}';
select throws_ok($$select public.set_demo_exchange_rate('NGN', 'SAR', 0.0026)$$, '42501', null,
  'operations admins need an MFA session to set rates');

set local request.jwt.claims = '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated", "aal": "aal2"}';
select lives_ok($$select public.set_demo_exchange_rate('NGN', 'SAR', 0.0026)$$, 'an operations admin with MFA sets a demo rate');
select is((select count(*) from public.audit_logs where action = 'fx.rate_set'), 1::bigint, 'the rate change is in the audit log');
select is((select actor_id from public.audit_logs where action = 'fx.rate_set'), 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid,
  'the audit log records who changed the rate');

select throws_like($$select public.reverse_transaction((select id from dep), 'short', 'reverse-key-0002')$$,
  '%reason_required%', 'a reversal needs a real reason');
select lives_ok($$select public.reverse_transaction((select id from dep), 'Duplicate demo deposit reported by customer', 'reverse-key-0003')$$,
  'an operations admin with MFA reverses a transaction');
select throws_like($$select public.reverse_transaction((select id from dep), 'Second attempt at the same reversal', 'reverse-key-0004')$$,
  '%not_reversible%', 'a transaction cannot be reversed twice');
select throws_ok($$select public.grant_role('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'operations_admin')$$, '42501', null,
  'operations admins cannot grant roles');
select throws_ok($$select public.set_app_setting('live_postings_enabled', 'true')$$, '42501', null,
  'operations admins cannot change platform settings');

reset role;
select is((select status::text from ledger.transactions where id = (select id from dep)), 'reversed',
  'the original journal is marked reversed');
select is(pg_temp.balance(), 0::bigint, 'the reversal restored the balance');
select is((select count(*) from ledger.entries e join ledger.transactions t on t.id = e.transaction_id
           where t.reverses_transaction_id = (select id from dep)), 2::bigint,
  'the reversal is a new journal with mirrored entries');
select is((select count(*) from ledger.find_balance_mismatches()), 0::bigint, 'balances still reconcile after the reversal');

-- Super admin -------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated", "aal": "aal2"}';
select lives_ok($$select public.grant_role('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'operations_admin')$$,
  'a super admin with MFA grants a role');
select throws_like($$select public.revoke_role('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'super_admin')$$,
  '%cannot_revoke_own_super_admin%', 'a super admin cannot remove their own super admin role');
select is((select count(*) from public.audit_logs where action = 'role.granted'), 1::bigint, 'role changes are audited');

select * from finish();
rollback;
