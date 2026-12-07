-- Profile settings and the support centre: preferences, contact details, security notices,
-- card notifications and customer tickets. Each customer touches only their own records.
begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-1111-4111-8111-111111111111', 'amina@example.test', now()),
  ('22222222-2222-4222-8222-222222222222', 'bola@example.test', now()),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'support@example.test', now());
update public.profiles set onboarding_status = 'completed';
insert into public.user_roles (user_id, role) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'support_agent');

set local role service_role;
select public.open_demo_wallets('11111111-1111-4111-8111-111111111111');
select public.open_demo_wallets('22222222-2222-4222-8222-222222222222');
reset role;

-- Signed in as Amina ----------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "aal": "aal1"}';

-- Preferences
select is((select count(*) from public.user_preferences), 0::bigint, 'no preferences row until the first change');
select throws_ok($$insert into public.user_preferences (user_id) values ('11111111-1111-4111-8111-111111111111')$$,
  '42501', null, 'preferences cannot be written directly');
select throws_like($$select public.update_my_preferences(true, null, false)$$, '%invalid_preferences%',
  'every preference must be given');

-- Card notifications follow the preference (default: on)
create temporary table v on commit drop as select * from public.request_demo_card('virtual');
grant select on v to authenticated;
select is((select title_key from public.notifications where notification_type = 'card'), 'notifications.card_activated.title',
  'a ready virtual card sends a card notification, stored as a translation key');
select public.set_card_frozen((select id from v), true);
select is((select count(*) from public.notifications where notification_type = 'card'), 2::bigint,
  'freezing a card sends another');
select is((select params ->> 'card_id' from public.notifications where title_key = 'notifications.card_frozen.title'),
  (select id::text from v), 'the notification links to the card');

select lives_ok($$select public.update_my_preferences(false, true, true)$$, 'Amina can change her preferences');
select ok((select not notify_card_updates and notify_support_replies and hide_balances from public.user_preferences),
  'the preferences are saved');
select public.set_card_frozen((select id from v), false);
select is((select count(*) from public.notifications where notification_type = 'card'), 2::bigint,
  'with card updates off, unfreezing sends nothing');

-- Contact details
select lives_ok($$select public.update_my_phone('+2348031234567')$$, 'Amina can change her phone number');
select is((select phone_number from public.profiles), '+2348031234567', 'the new number is saved');
select throws_like($$select public.update_my_phone('08031234567')$$, '%invalid_phone%', 'a number must be in international format');
select throws_ok($$update public.profiles set email = 'new@example.test' where id = '11111111-1111-4111-8111-111111111111'$$,
  '42501', null, 'the email cannot be changed directly');

-- Security notices
select lives_ok($$select public.record_security_event('password_changed')$$, 'a password change is recorded');
select is((select count(*) from public.notifications where notification_type = 'security'), 1::bigint,
  'and arrives as a security notification');
select throws_like($$select public.record_security_event('anything_else')$$, '%invalid_event%', 'only known events are accepted');

-- Support tickets
create temporary table t on commit drop as
  select public.create_support_ticket('account', 'Change my email', 'I would like to use a new email address.') as id;
grant select on t to authenticated, service_role;
select is((select status::text from public.support_tickets where id = (select id from t)), 'open', 'a new ticket is open');
select throws_like($$select public.create_support_ticket('general', 'Hi', 'Too short a subject here.')$$, '%invalid_ticket%',
  'a subject needs at least three characters');
select throws_like($$select public.create_support_ticket('general', 'Question', 'Short')$$, '%invalid_ticket%',
  'a description needs at least ten characters');
select throws_ok($$insert into public.support_ticket_messages (ticket_id, author_id, body) values ((select id from t), '11111111-1111-4111-8111-111111111111', 'direct')$$,
  '42501', null, 'messages cannot be inserted directly');
select lives_ok($$select public.reply_to_my_ticket((select id from t), 'Here are more details.')$$, 'Amina can add to her ticket');
select is((select count(*) from public.support_ticket_messages where ticket_id = (select id from t)), 1::bigint,
  'her message is on the ticket');

select public.create_support_ticket('general', 'Question two', 'Another general question for support.');
select public.create_support_ticket('general', 'Question three', 'Another general question for support.');
select public.create_support_ticket('general', 'Question four', 'Another general question for support.');
select public.create_support_ticket('general', 'Question five', 'Another general question for support.');
select throws_like($$select public.create_support_ticket('general', 'Question six', 'Another general question for support.')$$,
  '%rate_limited%', 'at most five new tickets a day');

-- Signed in as Bola -----------------------------------------------------------------
set local request.jwt.claims = '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated", "aal": "aal1"}';
select is((select count(*) from public.support_tickets), 0::bigint, 'Bola cannot see Amina''s tickets');
select is((select count(*) from public.user_preferences), 0::bigint, 'or her preferences');
select throws_like($$select public.reply_to_my_ticket((select id from t), 'Not my ticket')$$, '%ticket_not_found%',
  'Bola cannot write on Amina''s ticket');

-- Staff reply; Amina has support replies on --------------------------------------------
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated", "aal": "aal2"}';
select public.admin_reply_ticket((select id from t), 'We can help with that.');

set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "aal": "aal1"}';
select is((select status::text from public.support_tickets where id = (select id from t)), 'waiting_on_customer',
  'a staff reply waits on the customer');
select is((select count(*) from public.notifications where notification_type = 'support'), 1::bigint,
  'Amina is told about the reply');
select public.reply_to_my_ticket((select id from t), 'Thank you, my new email is ready.');
select is((select status::text from public.support_tickets where id = (select id from t)), 'open',
  'her answer reopens the ticket');

-- With support replies switched off, the next reply sends nothing.
select public.update_my_preferences(true, false, false);
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated", "aal": "aal2"}';
select public.admin_reply_ticket((select id from t), 'Done.');
select public.admin_update_ticket((select id from t), 'closed');
set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "aal": "aal1"}';
select is((select count(*) from public.notifications where notification_type = 'support'), 1::bigint,
  'with support replies off, no new notification');
select throws_like($$select public.reply_to_my_ticket((select id from t), 'One more thing')$$, '%ticket_closed%',
  'a closed ticket takes no more messages');

-- Not signed in ---------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role": "anon"}';
select throws_ok($$select public.create_support_ticket('general', 'Anonymous', 'An anonymous enquiry text.')$$,
  '42501', null, 'anonymous visitors cannot open tickets');

-- Audit trail ---------------------------------------------------------------------------
reset role;
select is((select count(*) from public.audit_logs where action = 'support.ticket_created'), 5::bigint,
  'each new ticket is audited');
select is((select count(*) from public.audit_logs where action in ('profile.preferences_updated', 'profile.phone_changed', 'security.password_changed')), 4::bigint,
  'preference, phone and password changes are audited');

select * from finish();
rollback;
