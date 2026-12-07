-- Structural guarantees: RLS everywhere, ledger hidden, money functions locked down.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

select is(
  (select count(*) from pg_tables where schemaname = 'public' and not rowsecurity), 0::bigint,
  'every table in public has row level security enabled');
select is(
  (select count(*) from pg_tables where schemaname = 'ledger' and not rowsecurity), 0::bigint,
  'every table in ledger has row level security enabled');
select is(
  (select count(*) from pg_tables where schemaname in ('public', 'ledger')), 22::bigint,
  'the schema has 22 tables (Phase 6 adds ledger.card_transactions)');

select ok(not has_schema_privilege('anon', 'ledger', 'USAGE'), 'anon cannot use the ledger schema');
select ok(not has_schema_privilege('authenticated', 'ledger', 'USAGE'), 'authenticated cannot use the ledger schema');

select ok(not has_function_privilege('authenticated', 'public.post_demo_deposit(uuid, char, bigint, text)', 'EXECUTE'),
  'signed-in users cannot post deposits directly');
select ok(not has_function_privilege('authenticated', 'public.execute_exchange(uuid, uuid, text)', 'EXECUTE'),
  'signed-in users cannot execute exchanges directly');
select ok(not has_function_privilege('anon', 'public.get_my_wallets()', 'EXECUTE'),
  'anonymous visitors cannot read wallets');
select ok(not has_table_privilege('authenticated', 'public.wallets', 'INSERT'),
  'signed-in users cannot insert wallets');

select is(
  (select value from public.app_settings where key = 'live_postings_enabled'), 'false'::jsonb,
  'live postings are disabled');
select is(
  (select count(*) from ledger.accounts where wallet_id is null and mode = 'demo'), 10::bigint,
  'five demo system accounts exist for each of NGN and SAR');

select * from finish();
rollback;
