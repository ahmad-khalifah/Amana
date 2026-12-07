-- Onboarding order is enforced in the database; identity is simulated, never "verified".
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-1111-4111-8111-111111111111', 'amina@example.test', null);

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "aal": "aal1"}';

select is(public.onboarding_mark_email_verified()::text, 'started', 'an unconfirmed email does not advance onboarding');
select throws_like($$select public.onboarding_save_personal_info('Amina Bello', '+2348012345678', 'NG')$$,
  '%onboarding_out_of_order%', 'personal details cannot come before email verification');

reset role;
update auth.users set email_confirmed_at = now() where id = '11111111-1111-4111-8111-111111111111';
set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "aal": "aal1"}';

select is(public.onboarding_mark_email_verified()::text, 'email_verified', 'a confirmed email advances to email_verified');
select is(public.onboarding_mark_email_verified()::text, 'email_verified', 'marking again is harmless');
select throws_like($$select public.onboarding_submit_identity()$$, '%onboarding_out_of_order%',
  'identity cannot be skipped to');
select throws_like($$select public.onboarding_save_personal_info('Amina Bello', '08012345678', 'NG')$$,
  '%invalid_phone_number%', 'phone numbers must be in international format');
select throws_like($$select public.onboarding_save_personal_info(' ', '+2348012345678', 'NG')$$,
  '%invalid_full_name%', 'a name is required');
select is(public.onboarding_save_personal_info('  Amina Bello ', '+2348012345678', 'NG')::text, 'personal_info_completed',
  'valid personal details advance onboarding');
select is((select full_name from public.profiles), 'Amina Bello', 'the name is stored trimmed');
select throws_like($$select public.onboarding_accept_terms('2026-12-demo')$$, '%onboarding_out_of_order%',
  'terms cannot be accepted before the identity step');
select throws_ok($$update public.profiles set onboarding_status = 'completed'$$, '42501', null,
  'customers cannot set their own onboarding status');

select is(public.onboarding_submit_identity()::text, 'identity_simulated', 'the simulated identity check advances onboarding');
select is((select status::text from public.identity_checks), 'simulated_pass', 'the check is recorded as simulated, not verified');
select is(public.onboarding_save_personal_info('Amina B. Bello', '+2348012345678', 'NG')::text, 'identity_simulated',
  'editing details later does not move the status back');

select throws_like($$select public.onboarding_accept_terms('2020-01-old')$$, '%terms_version_mismatch%',
  'only the published terms version can be accepted');
select is(public.onboarding_accept_terms(public.current_terms_version())::text, 'terms_accepted', 'accepting the terms advances onboarding');
select throws_ok($$select public.complete_onboarding('11111111-1111-4111-8111-111111111111')$$, '42501', null,
  'customers cannot complete onboarding themselves');

reset role;
set local role service_role;
select is(public.complete_onboarding('11111111-1111-4111-8111-111111111111')::text, 'completed', 'the server completes onboarding');
select is(public.complete_onboarding('11111111-1111-4111-8111-111111111111')::text, 'completed', 'completing twice is harmless');
reset role;
select is((select count(*) from public.wallets where user_id = '11111111-1111-4111-8111-111111111111'), 2::bigint,
  'NGN and SAR wallets are open');
select is((select b.balance_minor from public.wallets w join ledger.accounts a on a.wallet_id = w.id
           join ledger.account_balances b on b.account_id = a.id
           where w.user_id = '11111111-1111-4111-8111-111111111111' and w.currency = 'NGN'), 50000000::bigint,
  'the one-off demo funding of NGN 500,000.00 was added exactly once');

select * from finish();
rollback;
