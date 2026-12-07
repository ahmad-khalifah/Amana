-- Amana · Phase 4 · Wallet activity and notifications
-- Adds filtered, keyset-paginated transaction history and a notification for every posted journal.

-- History with filters. Keyset pagination on (created_at, id) so equal timestamps never skip rows.
create or replace function public.list_my_transactions(
  p_limit integer default 20,
  p_before timestamptz default null,
  p_before_id uuid default null,
  p_currency char(3) default null,
  p_type public.transaction_type default null
)
returns table (
  transaction_id uuid, reference text, transaction_type public.transaction_type,
  status public.transaction_status, mode public.money_mode,
  description_key text, description_params jsonb,
  primary_amount_minor bigint, primary_currency char(3),
  movements jsonb, created_at timestamptz, completed_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select t.id, t.reference, t.transaction_type, t.status, t.mode,
         t.description_key, t.description_params, t.primary_amount_minor, t.primary_currency,
         (select jsonb_agg(jsonb_build_object('currency', m.currency, 'net_minor', m.net::text) order by m.currency)
          from (
            select e.currency,
                   sum(case when e.direction = 'credit' then e.amount_minor else -e.amount_minor end) as net
            from ledger.entries e
            join ledger.accounts a on a.id = e.account_id
            join public.wallets w on w.id = a.wallet_id
            where e.transaction_id = t.id and w.user_id = auth.uid()
            group by e.currency
          ) m),
         t.created_at, t.completed_at
  from ledger.transactions t
  where t.user_id = auth.uid()
    and (p_type is null or t.transaction_type = p_type)
    and (p_before is null
         or (p_before_id is null and t.created_at < p_before)
         or (p_before_id is not null and (t.created_at, t.id) < (p_before, p_before_id)))
    and (p_currency is null or exists (
          select 1 from ledger.entries e
          join ledger.accounts a on a.id = e.account_id
          join public.wallets w on w.id = a.wallet_id
          where e.transaction_id = t.id and w.user_id = auth.uid() and e.currency = p_currency))
  order by t.created_at desc, t.id desc
  limit least(greatest(coalesce(p_limit, 20), 1), 100);
$$;
revoke all on function public.list_my_transactions(integer, timestamptz, uuid, char, public.transaction_type) from public, anon;
grant execute on function public.list_my_transactions(integer, timestamptz, uuid, char, public.transaction_type) to authenticated;

create index transactions_user_created_id_idx on ledger.transactions (user_id, created_at desc, id desc);

-- One notification per posted journal, as translation keys plus values.
create or replace function private.notify_on_posting()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null and new.posting_status = 'posted' then
    insert into public.notifications (user_id, title_key, message_key, params, notification_type)
    values (
      new.user_id,
      'notifications.' || new.transaction_type::text || '.title',
      'notifications.' || new.transaction_type::text || '.body',
      coalesce(new.description_params, '{}'::jsonb) || jsonb_build_object(
        'reference', new.reference,
        'transaction_id', new.id,
        'amount_minor', new.primary_amount_minor::text,
        'currency', new.primary_currency),
      'transaction'
    );
  end if;
  return new;
end;
$$;
revoke all on function private.notify_on_posting() from public;

create trigger transactions_notify after insert on ledger.transactions
  for each row execute function private.notify_on_posting();
