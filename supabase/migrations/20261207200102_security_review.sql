-- Amana · Phase 8 · Security review follow-ups (docs/security-review.md)
-- Indexes for foreign keys the database advisor reported, where rows can be deleted or
-- looked up by the referenced user. Only adds indexes; no data or column changes.
-- (Foreign keys to the small currencies table are left unindexed: currencies are never deleted.)

create index if not exists support_ticket_messages_author_idx on public.support_ticket_messages (author_id);
create index if not exists user_roles_granted_by_idx on public.user_roles (granted_by);
create index if not exists exchange_rates_set_by_idx on public.exchange_rates (set_by);
create index if not exists fee_schedules_created_by_idx on public.fee_schedules (created_by);
