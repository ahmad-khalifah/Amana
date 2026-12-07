-- Demo cards: requests, delivery, freeze, simulated payments, isolation and what is never stored.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-1111-4111-8111-111111111111', 'amina@example.test', now()),
  ('22222222-2222-4222-8222-222222222222', 'bola@example.test', now());
update public.profiles set onboarding_status = 'completed';

set local role service_role;
select public.open_demo_wallets('11111111-1111-4111-8111-111111111111');
select public.open_demo_wallets('22222222-2222-4222-8222-222222222222');
select public.post_demo_deposit('11111111-1111-4111-8111-111111111111', 'NGN', 50000000, 'cards-dep-0001');
create temporary table q on commit drop as
  select * from public.create_exchange_quote('11111111-1111-4111-8111-111111111111', 'NGN', 'SAR', 10000000);
grant select on q to service_role;
select public.execute_exchange('11111111-1111-4111-8111-111111111111', (select id from q), 'cards-fx-0001'); -- SAR 250.00
reset role;

-- Nothing that could pass for a payment credential exists in the schema.
select is(
  (select count(*) from information_schema.columns
   where table_schema = 'public' and table_name = 'cards'
     and column_name ~* '(pan|card_number|number|cvv|cvc|expir|exp_)' and column_name <> 'last4'),
  0::bigint, 'cards has no column for card numbers, CVVs or expiry dates');

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "aal": "aal1"}';

-- Virtual card
create temporary table v on commit drop as select * from public.request_demo_card('virtual');
grant select on v to service_role;
select is((select card_status::text from v), 'active', 'a virtual demo card is active at once');
select ok((select last4 ~ '^[0-9]{4}$' and is_fictional and mode = 'demo' from v), 'it has four display digits, marked fictional and demo');
select is((select currency from public.wallets where id = (select wallet_id from v)), 'SAR', 'it spends from the riyal wallet');
select throws_like($$select public.request_demo_card('virtual')$$, '%card_exists%', 'only one open virtual card');
select is((select count(*) from public.card_events where card_id = (select id from v)), 2::bigint, 'requested and activated events');

-- Physical card and its simulated delivery
select throws_like($$select public.request_demo_card('physical')$$, '%address_required%', 'a physical card needs an address');
select throws_like($$select public.request_demo_card('physical', '1 Road', null, 'Kano', null, 'US')$$, '%address_required%',
  'delivery is to Nigeria or Saudi Arabia only');
create temporary table p on commit drop as
  select * from public.request_demo_card('physical', '12 Bompai Road', null, 'Kano', 'Kano', 'ng');
grant select on p to service_role;
select is((select card_status::text from p), 'requested', 'a physical card starts as requested');
select is((select country from public.card_delivery_addresses where card_id = (select id from p)), 'NG', 'the address is stored, country upper-cased');
select throws_like($$select public.activate_card((select id from p))$$, '%card_not_delivered%', 'cannot activate before delivery');
select is((select card_status::text from public.advance_demo_card_delivery((select id from p))), 'in_production', 'delivery: in production');
select is((select card_status::text from public.advance_demo_card_delivery((select id from p))), 'dispatched', 'delivery: dispatched');
select is((select card_status::text from public.advance_demo_card_delivery((select id from p))), 'delivered', 'delivery: delivered');
select throws_like($$select public.advance_demo_card_delivery((select id from p))$$, '%delivery_complete%', 'no step after delivered');
select is((select card_status::text from public.activate_card((select id from p))), 'active', 'the customer activates the delivered card');
select throws_like($$select public.advance_demo_card_delivery((select id from v))$$, '%not_a_demo_delivery%', 'virtual cards have no delivery');

-- Freeze and unfreeze
select is((select card_status::text from public.set_card_frozen((select id from v), true)), 'frozen', 'freeze');
select throws_like($$select public.set_card_frozen((select id from v), true)$$, '%card_not_active%', 'cannot freeze twice');

-- Direct writes are refused.
select throws_ok($$update public.cards set card_status = 'active' where id = (select id from v)$$, '42501', null,
  'customers cannot change a card directly');
select throws_ok($$select public.post_demo_card_payment('11111111-1111-4111-8111-111111111111', (select id from v), 'hotel', 100, 'cards-direct-01')$$,
  '42501', null, 'customers cannot post card payments directly');

-- Another customer
set local request.jwt.claims = '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated", "aal": "aal1"}';
select is((select count(*) from public.cards), 0::bigint, 'Bola sees no cards of Amina''s');
select throws_like($$select public.set_card_frozen((select id from v), false)$$, '%card_not_found%', 'Bola cannot unfreeze Amina''s card');
reset role;

-- Payments (server side)
set local role service_role;
select throws_like($$select public.post_demo_card_payment('11111111-1111-4111-8111-111111111111', (select id from v), 'hotel', 5000, 'cards-pay-0001')$$,
  '%card_frozen%', 'a frozen card declines');
select throws_like($$select public.post_demo_card_payment('22222222-2222-4222-8222-222222222222', (select id from p), 'hotel', 5000, 'cards-pay-0002')$$,
  '%card_not_found%', 'nobody can pay with another customer''s card');
select throws_like($$select public.post_demo_card_payment('11111111-1111-4111-8111-111111111111', (select id from p), 'casino', 5000, 'cards-pay-0003')$$,
  '%invalid_merchant%', 'only the demo merchants');
select throws_like($$select public.post_demo_card_payment('11111111-1111-4111-8111-111111111111', (select id from p), 'hotel', 30000, 'cards-pay-0004')$$,
  '%insufficient_funds%', 'cannot spend more than the riyal balance');
create temporary table pay on commit drop as
  select * from public.post_demo_card_payment('11111111-1111-4111-8111-111111111111', (select id from p), 'hotel', 5000, 'cards-pay-0005');
grant select on pay to authenticated;
select is(
  (select transaction_id from public.post_demo_card_payment('11111111-1111-4111-8111-111111111111', (select id from p), 'hotel', 5000, 'cards-pay-0005')),
  (select transaction_id from pay), 'a replayed payment returns the original');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "aal": "aal1"}';
select is((select balance_minor from public.get_my_wallets() where currency = 'SAR'), 20000::bigint, 'SAR 250.00 less SAR 50.00');
select is((select count(*) from public.list_my_card_transactions((select id from p))), 1::bigint, 'the payment is in the card history');
select is((select count(*) from public.list_my_card_transactions((select id from v))), 0::bigint, 'and not in the other card''s');
reset role;

select * from finish();
rollback;
