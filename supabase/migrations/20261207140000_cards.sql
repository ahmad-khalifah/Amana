-- Amana · Phase 6 · Card management (fictional demo cards only)
-- Customers can request a virtual or physical demo card, follow a simulated delivery, freeze and
-- unfreeze, and make simulated card payments from the riyal wallet. No card number, CVV or expiry
-- date is ever generated or stored: only four random digits for display, flagged as fictional.
-- This migration only adds objects; no existing data or column changes.

-- ---------------------------------------------------------------------------
-- Constraints and links
-- ---------------------------------------------------------------------------
-- At most one open card of each type per customer.
create unique index cards_one_open_per_type on public.cards (user_id, card_type) where card_status <> 'cancelled';

-- Which card made which payment. Written only by post_demo_card_payment, in the same database
-- transaction as the journal. Append-only, like the rest of the ledger.
create table ledger.card_transactions (
  transaction_id uuid primary key references ledger.transactions (id) on delete restrict,
  card_id        uuid not null references public.cards (id) on delete restrict,
  merchant_key   text not null check (merchant_key in ('hotel', 'restaurant', 'groceries', 'transport', 'pharmacy')),
  created_at     timestamptz not null default now()
);
create index card_transactions_card_idx on ledger.card_transactions (card_id, created_at desc);
alter table ledger.card_transactions enable row level security;
revoke all on ledger.card_transactions from public, anon, authenticated;
create trigger card_transactions_append_only before update or delete on ledger.card_transactions
  for each row execute function private.prevent_mutation();

-- ---------------------------------------------------------------------------
-- Customer card actions (authenticated; the card owner is always auth.uid())
-- ---------------------------------------------------------------------------
create or replace function private.own_card_for_update(p_card_id uuid)
returns public.cards language plpgsql security definer set search_path = '' as $$
declare v_card public.cards;
begin
  select * into v_card from public.cards c where c.id = p_card_id and c.user_id = auth.uid() for update;
  if not found then
    raise exception 'card_not_found' using errcode = 'P0001';
  end if;
  return v_card;
end;
$$;
revoke all on function private.own_card_for_update(uuid) from public;

create or replace function public.request_demo_card(
  p_card_type     public.card_type,
  p_address_line1 text default null,
  p_address_line2 text default null,
  p_city          text default null,
  p_state_region  text default null,
  p_country       char(2) default null
) returns public.cards
language plpgsql security definer set search_path = '' as $$
declare
  v_uid    uuid := auth.uid();
  v_wallet uuid;
  v_card   public.cards;
begin
  if v_uid is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  perform private.require_onboarding_at_least(v_uid, 'completed');

  -- Demo cards spend from the riyal wallet: they are travel cards for Saudi Arabia.
  select w.id into v_wallet from public.wallets w
  where w.user_id = v_uid and w.currency = 'SAR' and w.mode = 'demo' and w.status = 'active';
  if v_wallet is null then
    raise exception 'wallet_not_found: SAR demo' using errcode = 'P0001';
  end if;

  if p_card_type = 'physical' and (
       nullif(btrim(p_address_line1), '') is null or nullif(btrim(p_city), '') is null
       or p_country is null or upper(p_country) not in ('NG', 'SA')) then
    raise exception 'address_required' using errcode = 'P0001';
  end if;

  begin
    insert into public.cards (user_id, wallet_id, card_type, card_status, last4, is_fictional, mode)
    values (
      v_uid, v_wallet, p_card_type,
      case when p_card_type = 'virtual' then 'active' else 'requested' end::public.card_status,
      lpad(floor(random() * 10000)::int::text, 4, '0'),
      true, 'demo'
    )
    returning * into v_card;
  exception when unique_violation then
    raise exception 'card_exists' using errcode = 'P0001';
  end;

  insert into public.card_events (card_id, event_type, actor_id) values (v_card.id, 'requested', v_uid);
  if p_card_type = 'virtual' then
    insert into public.card_events (card_id, event_type, actor_id) values (v_card.id, 'activated', v_uid);
  else
    insert into public.card_delivery_addresses (card_id, address_line1, address_line2, city, state_region, country)
    values (v_card.id, btrim(p_address_line1), nullif(btrim(p_address_line2), ''), btrim(p_city),
            nullif(btrim(p_state_region), ''), upper(p_country));
  end if;

  perform private.write_audit('card.requested', 'card', v_card.id::text,
    jsonb_build_object('card_type', p_card_type, 'mode', 'demo'), v_uid, 'customer');
  return v_card;
end;
$$;

create or replace function public.set_card_frozen(p_card_id uuid, p_frozen boolean)
returns public.cards language plpgsql security definer set search_path = '' as $$
declare v_card public.cards;
begin
  v_card := private.own_card_for_update(p_card_id);
  if p_frozen and v_card.card_status <> 'active' then
    raise exception 'card_not_active' using errcode = 'P0001';
  end if;
  if not p_frozen and v_card.card_status <> 'frozen' then
    raise exception 'card_not_frozen' using errcode = 'P0001';
  end if;

  update public.cards set card_status = case when p_frozen then 'frozen' else 'active' end::public.card_status
  where id = p_card_id returning * into v_card;
  insert into public.card_events (card_id, event_type, actor_id)
  values (p_card_id, case when p_frozen then 'frozen' else 'unfrozen' end, auth.uid());
  perform private.write_audit(case when p_frozen then 'card.frozen' else 'card.unfrozen' end,
    'card', p_card_id::text, jsonb_build_object('mode', v_card.mode), auth.uid(), 'customer');
  return v_card;
end;
$$;

-- Demo only: moves a physical card one step along the simulated delivery.
-- A real card would advance on events from the issuing and delivery partners.
create or replace function public.advance_demo_card_delivery(p_card_id uuid)
returns public.cards language plpgsql security definer set search_path = '' as $$
declare
  v_card public.cards;
  v_next public.card_status;
begin
  v_card := private.own_card_for_update(p_card_id);
  if v_card.mode <> 'demo' or v_card.card_type <> 'physical' then
    raise exception 'not_a_demo_delivery' using errcode = 'P0001';
  end if;
  v_next := case v_card.card_status
    when 'requested' then 'in_production'
    when 'in_production' then 'dispatched'
    when 'dispatched' then 'delivered'
  end;
  if v_next is null then
    raise exception 'delivery_complete' using errcode = 'P0001';
  end if;

  update public.cards set card_status = v_next where id = p_card_id returning * into v_card;
  insert into public.card_events (card_id, event_type, actor_id) values (p_card_id, v_next::text, auth.uid());
  perform private.write_audit('card.delivery_advanced', 'card', p_card_id::text,
    jsonb_build_object('status', v_next, 'mode', 'demo'), auth.uid(), 'customer');
  return v_card;
end;
$$;

create or replace function public.activate_card(p_card_id uuid)
returns public.cards language plpgsql security definer set search_path = '' as $$
declare v_card public.cards;
begin
  v_card := private.own_card_for_update(p_card_id);
  if v_card.card_status <> 'delivered' then
    raise exception 'card_not_delivered' using errcode = 'P0001';
  end if;
  update public.cards set card_status = 'active' where id = p_card_id returning * into v_card;
  insert into public.card_events (card_id, event_type, actor_id) values (p_card_id, 'activated', auth.uid());
  perform private.write_audit('card.activated', 'card', p_card_id::text,
    jsonb_build_object('mode', v_card.mode), auth.uid(), 'customer');
  return v_card;
end;
$$;

-- ---------------------------------------------------------------------------
-- Simulated card payment (service_role only; the server passes the session user id)
-- Debits the card's wallet and credits the card settlement account. Never a real payment.
-- ---------------------------------------------------------------------------
create or replace function public.post_demo_card_payment(
  p_user_id uuid, p_card_id uuid, p_merchant_key text, p_amount_minor bigint, p_idempotency_key text
) returns public.posted_transaction
language plpgsql security definer set search_path = '' as $$
declare
  v_card     public.cards;
  v_currency char(3);
  v_existing ledger.transactions;
  v_tx       ledger.transactions;
begin
  if p_amount_minor is null or p_amount_minor <= 0 then
    raise exception 'invalid_amount' using errcode = 'P0001';
  end if;
  if p_merchant_key is null or p_merchant_key not in ('hotel', 'restaurant', 'groceries', 'transport', 'pharmacy') then
    raise exception 'invalid_merchant' using errcode = 'P0001';
  end if;

  select * into v_card from public.cards c where c.id = p_card_id and c.user_id = p_user_id for update;
  if not found then
    raise exception 'card_not_found' using errcode = 'P0001';
  end if;
  select w.currency into v_currency from public.wallets w where w.id = v_card.wallet_id;

  -- A replay of a payment that already posted returns it, even if the card was frozen since.
  select * into v_existing from ledger.transactions t
  where t.user_id = p_user_id and t.idempotency_key = p_idempotency_key;
  if found then
    perform ledger.assert_same_request(v_existing, 'card_payment', p_amount_minor, v_currency, null, null);
    return private.summarise(v_existing);
  end if;

  if v_card.card_status = 'frozen' then
    raise exception 'card_frozen' using errcode = 'P0001';
  end if;
  if v_card.card_status <> 'active' or v_card.mode <> 'demo' then
    raise exception 'card_not_active' using errcode = 'P0001';
  end if;
  perform private.check_limits(p_user_id, v_currency, p_amount_minor);

  v_tx := ledger.post_transaction(
    p_user_id, p_idempotency_key, 'card_payment', 'demo',
    'transactions.description.cardPayment',
    jsonb_build_object('merchant', p_merchant_key, 'card_last4', v_card.last4, 'card_id', v_card.id),
    p_amount_minor, v_currency,
    jsonb_build_array(
      jsonb_build_object('account_id', private.customer_account(p_user_id, v_currency, 'demo'), 'direction', 'debit', 'amount_minor', p_amount_minor),
      jsonb_build_object('account_id', private.system_account('card_settlement', v_currency, 'demo'), 'direction', 'credit', 'amount_minor', p_amount_minor)
    )
  );
  insert into ledger.card_transactions (transaction_id, card_id, merchant_key)
  values (v_tx.id, p_card_id, p_merchant_key) on conflict (transaction_id) do nothing;
  return private.summarise(v_tx);
end;
$$;

-- ---------------------------------------------------------------------------
-- Reads
-- ---------------------------------------------------------------------------
create or replace function public.list_my_card_transactions(p_card_id uuid, p_limit integer default 20)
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
  from ledger.card_transactions ct
  join ledger.transactions t on t.id = ct.transaction_id
  join public.cards c on c.id = ct.card_id
  where ct.card_id = p_card_id and c.user_id = auth.uid() and t.user_id = auth.uid()
  order by t.created_at desc, t.id desc
  limit least(greatest(coalesce(p_limit, 20), 1), 100);
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke all on function public.request_demo_card(public.card_type, text, text, text, text, char) from public, anon;
revoke all on function public.set_card_frozen(uuid, boolean) from public, anon;
revoke all on function public.advance_demo_card_delivery(uuid) from public, anon;
revoke all on function public.activate_card(uuid) from public, anon;
revoke all on function public.list_my_card_transactions(uuid, integer) from public, anon;
grant execute on function public.request_demo_card(public.card_type, text, text, text, text, char) to authenticated;
grant execute on function public.set_card_frozen(uuid, boolean) to authenticated;
grant execute on function public.advance_demo_card_delivery(uuid) to authenticated;
grant execute on function public.activate_card(uuid) to authenticated;
grant execute on function public.list_my_card_transactions(uuid, integer) to authenticated;

revoke all on function public.post_demo_card_payment(uuid, uuid, text, bigint, text) from public, anon, authenticated;
grant execute on function public.post_demo_card_payment(uuid, uuid, text, bigint, text) to service_role;
