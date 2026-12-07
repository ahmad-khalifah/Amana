-- Admin console functions: who may call them, what they return, and what they record.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-1111-4111-8111-111111111111', 'amina@example.test', now()),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'support@example.test', now()),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'super@example.test', now());
insert into public.user_roles (user_id, role) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'support_agent'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'super_admin');

set local role service_role;
select public.open_demo_wallets('11111111-1111-4111-8111-111111111111');
select public.post_demo_deposit('11111111-1111-4111-8111-111111111111', 'NGN', 2500000, 'console-dep-0001');
reset role;
create temporary table dep on commit drop as select id, reference from ledger.transactions where idempotency_key = 'console-dep-0001';
grant select on dep to authenticated;

-- The customer opens a support ticket about the deposit.
set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "aal": "aal1"}';
insert into public.support_tickets (user_id, category, subject, description, related_transaction_id)
values ('11111111-1111-4111-8111-111111111111', 'transaction_issue', 'Deposit question', 'Where did this come from?', (select id from dep));

-- Customers, even with MFA, have no access.
set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "aal": "aal2"}';
select throws_ok($$select public.admin_overview()$$, '42501', null, 'a customer cannot read the overview');
select throws_ok($$select * from public.admin_list_transactions()$$, '42501', null, 'a customer cannot list all transactions');
select throws_ok($$select public.admin_get_transaction((select id from dep))$$, '42501', null, 'a customer cannot open the ledger view');
select throws_ok($$select * from public.admin_list_wallets()$$, '42501', null, 'a customer cannot list wallets');
select throws_ok($$select public.admin_reply_ticket((select id from public.support_tickets limit 1), 'hello there')$$, '42501', null,
  'a customer cannot reply as staff');
select is(public.my_staff_roles(), '{}'::public.app_role[], 'a customer has no staff roles');

-- Staff without MFA have no access either.
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated", "aal": "aal1"}';
select throws_ok($$select public.admin_overview()$$, '42501', null, 'staff need an MFA session');
select is(public.my_staff_roles(), '{support_agent}'::public.app_role[], 'but can see their own roles, to be asked for MFA');

-- Support agent with MFA.
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated", "aal": "aal2"}';
select is((public.admin_overview() ->> 'users_total')::int, 1, 'the overview counts customers, not staff');
select is((public.admin_overview() ->> 'open_tickets')::int, 1, 'and open tickets');
select is((public.admin_overview() ->> 'ledger_balance_mismatches')::int, 0, 'and reports ledger integrity');
select is((public.admin_overview() ->> 'live_postings_enabled')::boolean, false, 'and that live postings are off');
select is((select count(*) from public.admin_list_transactions()), 1::bigint, 'staff see all transactions');
select is((select user_email from public.admin_list_transactions(p_reference => (select substr(reference, 5, 6) from dep))),
  'amina@example.test', 'searchable by part of the reference, with the customer''s email');
select is((select count(*) from public.admin_list_transactions(p_type => 'exchange')), 0::bigint, 'filterable by type');
select is((public.admin_get_transaction((select id from dep)) -> 'entries' -> 0 ->> 'amount_minor'), '2500000',
  'the ledger view has the entries, amounts as exact strings');
select is(jsonb_array_length(public.admin_get_transaction((select id from dep)) -> 'entries'), 2, 'both legs of the journal');
select is((select count(*) from public.audit_logs where action = 'admin.transaction_viewed'), 0::bigint,
  'support agents cannot read the audit log (operations can)');
select is((select balance_minor from public.admin_list_wallets('11111111-1111-4111-8111-111111111111') where currency = 'NGN'),
  2500000::bigint, 'wallet records include the ledger balance');
select lives_ok($$select public.admin_record_customer_view('11111111-1111-4111-8111-111111111111')$$, 'opening a customer record is recorded');

select lives_ok($$select public.admin_reply_ticket((select id from public.support_tickets limit 1), 'It is simulated demo funding.')$$,
  'staff reply to a ticket');
select is((select status::text from public.support_tickets limit 1), 'waiting_on_customer', 'a reply moves the ticket to waiting on customer');
select is((select status::text from public.admin_update_ticket((select id from public.support_tickets limit 1), 'resolved', true)),
  'resolved', 'staff resolve and take the ticket');
select throws_ok($$select * from public.admin_list_staff()$$, '42501', null, 'only a super admin lists staff');
reset role;

select is((select count(*) from public.notifications where title_key = 'notifications.support_reply.title'), 1::bigint,
  'the customer is notified of the reply');
select is((select array_agg(action order by id)::text from public.audit_logs where action like 'admin.%' or action like 'support.%'),
  '{admin.transaction_viewed,admin.transaction_viewed,admin.customer_viewed,support.replied,support.ticket_updated}',
  'views, replies and ticket changes are in the audit log');

select * from finish();
rollback;
