-- Amana · Phase 7 · Administration
-- Staff read functions for the ledger (which staff cannot query directly), a system overview,
-- support-ticket handling and staff management. Every function checks the caller's role and an
-- MFA (aal2) session inside the database; the admin pages check again on the server.
-- This migration only adds objects; no existing data or column changes.

-- ---------------------------------------------------------------------------
-- Guards
-- ---------------------------------------------------------------------------
create or replace function private.require_staff()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end;
$$;

create or replace function private.require_super_admin()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.require_staff(), private.require_super_admin() from public;

-- ---------------------------------------------------------------------------
-- Overview ("system activity")
-- ---------------------------------------------------------------------------
create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_staff();
  return jsonb_build_object(
    'users_total', (select count(*) from public.profiles p where not exists (select 1 from public.user_roles r where r.user_id = p.id)),
    'users_by_status', (
      select coalesce(jsonb_object_agg(s.onboarding_status, s.n), '{}'::jsonb)
      from (select p.onboarding_status, count(*) as n from public.profiles p group by p.onboarding_status) s),
    'users_last_7_days', (select count(*) from public.profiles p where p.created_at >= now() - interval '7 days'),
    'transactions_last_24_hours', (select count(*) from ledger.transactions t where t.created_at >= now() - interval '24 hours'),
    'transactions_by_type_24h', (
      select coalesce(jsonb_object_agg(s.transaction_type, s.n), '{}'::jsonb)
      from (select t.transaction_type, count(*) as n from ledger.transactions t
            where t.created_at >= now() - interval '24 hours' group by t.transaction_type) s),
    'open_tickets', (select count(*) from public.support_tickets t where t.status in ('open', 'in_progress', 'waiting_on_customer')),
    'cards_by_status', (
      select coalesce(jsonb_object_agg(s.card_status, s.n), '{}'::jsonb)
      from (select c.card_status, count(*) as n from public.cards c group by c.card_status) s),
    'ledger_balance_mismatches', (select count(*) from ledger.find_balance_mismatches()),
    'ledger_unbalanced_journals', (select count(*) from ledger.find_unbalanced_journals()),
    'live_postings_enabled', coalesce((select (s.value)::boolean from public.app_settings s where s.key = 'live_postings_enabled'), false)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Transactions and wallets
-- ---------------------------------------------------------------------------
create or replace function public.admin_list_transactions(
  p_user_id   uuid default null,
  p_type      public.transaction_type default null,
  p_status    public.transaction_status default null,
  p_reference text default null,
  p_limit     integer default 50,
  p_before    timestamptz default null,
  p_before_id uuid default null
)
returns table (
  transaction_id uuid, reference text, user_id uuid, user_email text,
  transaction_type public.transaction_type, status public.transaction_status,
  posting_status public.posting_status, mode public.money_mode,
  primary_amount_minor bigint, primary_currency char(3),
  description_key text, description_params jsonb, created_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_staff();
  return query
    select t.id, t.reference, t.user_id, p.email::text, t.transaction_type, t.status, t.posting_status, t.mode,
           t.primary_amount_minor, t.primary_currency, t.description_key, t.description_params, t.created_at
    from ledger.transactions t
    left join public.profiles p on p.id = t.user_id
    where (p_user_id is null or t.user_id = p_user_id)
      and (p_type is null or t.transaction_type = p_type)
      and (p_status is null or t.status = p_status)
      and (p_reference is null or t.reference ilike '%' || replace(replace(p_reference, '%', ''), '_', '\_') || '%')
      and (p_before is null or (t.created_at, t.id) < (p_before, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
    order by t.created_at desc, t.id desc
    limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

-- One journal with its entries, for the transaction detail page. Recorded as a view of the record.
create or replace function public.admin_get_transaction(p_transaction_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  perform private.require_staff();
  select jsonb_build_object(
    'id', t.id, 'reference', t.reference, 'user_id', t.user_id, 'user_email', p.email::text,
    'transaction_type', t.transaction_type, 'status', t.status, 'posting_status', t.posting_status,
    'mode', t.mode, 'description_key', t.description_key, 'description_params', t.description_params,
    'primary_amount_minor', t.primary_amount_minor::text, 'primary_currency', t.primary_currency,
    'idempotency_key', t.idempotency_key, 'quote_id', t.quote_id,
    'reverses_transaction_id', t.reverses_transaction_id,
    'reversed_by', (select r.id from ledger.transactions r where r.reverses_transaction_id = t.id limit 1),
    'created_at', t.created_at, 'completed_at', t.completed_at,
    'entries', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'account_type', a.account_type, 'currency', e.currency, 'direction', e.direction,
        'amount_minor', e.amount_minor::text, 'wallet_id', a.wallet_id) order by e.direction desc, a.account_type), '[]'::jsonb)
      from ledger.entries e join ledger.accounts a on a.id = e.account_id
      where e.transaction_id = t.id)
  ) into v
  from ledger.transactions t left join public.profiles p on p.id = t.user_id
  where t.id = p_transaction_id;
  if v is null then
    raise exception 'transaction_not_found' using errcode = 'P0001';
  end if;
  perform private.write_audit('admin.transaction_viewed', 'transaction', p_transaction_id::text, '{}'::jsonb);
  return v;
end;
$$;

create or replace function public.admin_list_wallets(p_user_id uuid default null, p_limit integer default 100, p_offset integer default 0)
returns table (
  wallet_id uuid, user_id uuid, user_email text, currency char(3), mode public.money_mode,
  status public.wallet_status, balance_minor bigint, created_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_staff();
  return query
    select w.id, w.user_id, p.email::text, w.currency, w.mode, w.status, coalesce(b.balance_minor, 0), w.created_at
    from public.wallets w
    join public.profiles p on p.id = w.user_id
    left join ledger.accounts a on a.wallet_id = w.id
    left join ledger.account_balances b on b.account_id = a.id
    where p_user_id is null or w.user_id = p_user_id
    order by w.created_at desc, w.currency
    limit least(greatest(coalesce(p_limit, 100), 1), 500) offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- Records that a member of staff opened a customer's record. Viewing personal data is audited.
create or replace function public.admin_record_customer_view(p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'profile_not_found' using errcode = 'P0001';
  end if;
  perform private.write_audit('admin.customer_viewed', 'profile', p_user_id::text, '{}'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- Support
-- ---------------------------------------------------------------------------
create or replace function public.admin_update_ticket(
  p_ticket_id uuid, p_status public.ticket_status default null, p_assign_to_me boolean default false
) returns public.support_tickets
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.support_tickets;
  v_new public.support_tickets;
begin
  perform private.require_staff();
  select * into v_old from public.support_tickets t where t.id = p_ticket_id for update;
  if not found then
    raise exception 'ticket_not_found' using errcode = 'P0001';
  end if;
  update public.support_tickets set
    status = coalesce(p_status, status),
    assigned_to = case when p_assign_to_me then auth.uid() else assigned_to end
  where id = p_ticket_id returning * into v_new;
  perform private.write_audit('support.ticket_updated', 'support_ticket', p_ticket_id::text,
    jsonb_build_object('status_before', v_old.status, 'status_after', v_new.status,
                       'assigned_before', v_old.assigned_to, 'assigned_after', v_new.assigned_to));
  return v_new;
end;
$$;

create or replace function public.admin_reply_ticket(p_ticket_id uuid, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_ticket public.support_tickets;
begin
  perform private.require_staff();
  if p_body is null or char_length(btrim(p_body)) < 2 or char_length(p_body) > 5000 then
    raise exception 'invalid_message' using errcode = 'P0001';
  end if;
  select * into v_ticket from public.support_tickets t where t.id = p_ticket_id for update;
  if not found then
    raise exception 'ticket_not_found' using errcode = 'P0001';
  end if;
  insert into public.support_ticket_messages (ticket_id, author_id, body, is_staff)
  values (p_ticket_id, auth.uid(), btrim(p_body), true);
  update public.support_tickets set
    status = case when status in ('open', 'in_progress') then 'waiting_on_customer'::public.ticket_status else status end,
    assigned_to = coalesce(assigned_to, auth.uid())
  where id = p_ticket_id;
  insert into public.notifications (user_id, title_key, message_key, params, notification_type)
  values (v_ticket.user_id, 'notifications.support_reply.title', 'notifications.support_reply.body',
          jsonb_build_object('subject', v_ticket.subject, 'ticket_id', v_ticket.id), 'support');
  perform private.write_audit('support.replied', 'support_ticket', p_ticket_id::text, '{}'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- Staff management (super admin)
-- ---------------------------------------------------------------------------
create or replace function public.admin_list_staff()
returns table (user_id uuid, email text, full_name text, roles public.app_role[], granted_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_super_admin();
  return query
    select p.id, p.email::text, p.full_name, array_agg(r.role order by r.role), min(r.granted_at)
    from public.user_roles r join public.profiles p on p.id = r.user_id
    group by p.id, p.email, p.full_name
    order by min(r.granted_at);
end;
$$;

-- The caller's own roles, for the admin shell (works before MFA so the page can ask for it).
create or replace function public.my_staff_roles()
returns public.app_role[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(r.role order by r.role), '{}') from public.user_roles r where r.user_id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke all on function public.admin_overview() from public, anon;
revoke all on function public.admin_list_transactions(uuid, public.transaction_type, public.transaction_status, text, integer, timestamptz, uuid) from public, anon;
revoke all on function public.admin_get_transaction(uuid) from public, anon;
revoke all on function public.admin_list_wallets(uuid, integer, integer) from public, anon;
revoke all on function public.admin_record_customer_view(uuid) from public, anon;
revoke all on function public.admin_update_ticket(uuid, public.ticket_status, boolean) from public, anon;
revoke all on function public.admin_reply_ticket(uuid, text) from public, anon;
revoke all on function public.admin_list_staff() from public, anon;
revoke all on function public.my_staff_roles() from public, anon;

grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_list_transactions(uuid, public.transaction_type, public.transaction_status, text, integer, timestamptz, uuid) to authenticated;
grant execute on function public.admin_get_transaction(uuid) to authenticated;
grant execute on function public.admin_list_wallets(uuid, integer, integer) to authenticated;
grant execute on function public.admin_record_customer_view(uuid) to authenticated;
grant execute on function public.admin_update_ticket(uuid, public.ticket_status, boolean) to authenticated;
grant execute on function public.admin_reply_ticket(uuid, text) to authenticated;
grant execute on function public.admin_list_staff() to authenticated;
grant execute on function public.my_staff_roles() to authenticated;
