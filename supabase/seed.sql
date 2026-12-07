-- Amana · local and staging demo seed. FICTIONAL DATA ONLY.
-- Runs after migrations on `supabase db reset`. Never run against production.

-- Demonstration NGN -> SAR rate. Clearly a demo value, set by "seed", not a market quote.
insert into public.exchange_rates (base_currency, quote_currency, rate, source)
values ('NGN', 'SAR', 0.002500000000, 'demo_manual');

-- Demonstration fee: NGN 500.00 fixed + 0.50%
insert into public.fee_schedules (base_currency, quote_currency, fixed_minor, percent_bps)
values ('NGN', 'SAR', 50000, 50);
