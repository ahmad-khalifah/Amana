-- Amana · Phase 1.1 · Indexes for foreign keys used in lookups
-- From the Supabase performance advisor. Additive only: no data or columns change.
-- Foreign keys to small, never-deleted reference rows (currencies, set_by/created_by) are left unindexed on purpose.

create index transactions_quote_idx on ledger.transactions (quote_id) where quote_id is not null;
create index cards_wallet_idx on public.cards (wallet_id);
create index exchange_quotes_rate_idx on public.exchange_quotes (rate_id);
create index support_tickets_related_transaction_idx on public.support_tickets (related_transaction_id)
  where related_transaction_id is not null;
create index support_tickets_assignee_idx on public.support_tickets (assigned_to, status)
  where assigned_to is not null;
