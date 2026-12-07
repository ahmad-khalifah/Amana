-- Amana · Phase 1 · Reference data every environment needs
-- (Demo rates and demo users are NOT here: they live in supabase/seed.sql.)

insert into public.currencies (code, minor_unit) values
  ('NGN', 2),
  ('SAR', 2);

insert into public.app_settings (key, value) values
  ('live_postings_enabled', 'false'::jsonb),
  ('quote_ttl_seconds', '60'::jsonb),
  ('posting_rate_limit_per_minute', '20'::jsonb);

-- Demo tier limits (minor units). Placeholder values for the demonstration environment;
-- real limits come from the KYC tiers agreed with a licensed partner.
--   NGN: 5,000,000.00 per transaction, 10,000,000.00 per day, 50,000,000.00 per month
--   SAR: 20,000.00 per transaction, 40,000.00 per day, 200,000.00 per month
insert into public.transaction_limits (tier, currency, per_transaction_max_minor, daily_max_minor, monthly_max_minor) values
  ('demo', 'NGN', 500000000, 1000000000, 5000000000),
  ('demo', 'SAR', 2000000, 4000000, 20000000);

-- System accounts for demo mode, one per type and currency, each with a balance row.
with created as (
  insert into ledger.accounts (account_type, currency, mode)
  select t.account_type, c.code, 'demo'::public.money_mode
  from unnest(array['demo_funding', 'fx_position', 'fee_revenue', 'card_settlement', 'suspense']::ledger.account_type[]) as t(account_type)
  cross join (values ('NGN'), ('SAR')) as c(code)
  returning id
)
insert into ledger.account_balances (account_id) select id from created;
