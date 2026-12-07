-- Amana · Phase 8 · Profile settings and the support centre (spec 4.9 and 4.10)
--
-- Adds customer preferences, card and security notifications, and the customer side of support.
-- Customers now open and answer support tickets only through functions, which check ownership,
-- lengths and rate limits and write the audit trail. Their direct insert and update privileges on
-- the support tables are removed; staff already use the admin_* functions.
-- This migration adds objects and tightens privileges. No existing row or column changes.

-- ---------------------------------------------------------------------------
-- Preferences (one optional row per customer; a missing row means the defaults)
-- ---------------------------------------------------------------------------
create table public.user_preferences (
  user_id                uuid primary key references public.profiles (id) on delete restrict,
  notify_card_updates    boolean not null default true,
  notify_support_replies boolean not null default true,
  hide_balances          boolean not null default false,
  updated_at             timestamptz not null default now()
);
comment on table public.user_preferences is
  'Customer settings. Transaction and security notifications cannot be switched off.';
create trigger user_preferences_set_updated_at before update on public.user_preferences
  for each row execute function private.set_updated_at();

alter table public.user_preferences enable row level security;
revoke all on public.user_preferences from public, anon, authenticated;
grant select on public.user_preferences to authenticated;
create policy preferences_read_own on public.user_preferences for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.update_my_preferences(
  p_notify_card_updates boolean, p_notify_support_replies boolean, p_hide_balances boolean
) returns public.user_preferences
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_row public.user_preferences;
begin
  if v_uid is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  perform private.require_onboarding_at_least(v_uid, 'completed');
  if p_notify_card_updates is null or p_notify_support_replies is null or p_hide_balances is null then
    raise exception 'invalid_preferences' using errcode = 'P0001';
  end if;
  insert into public.user_preferences (user_id, notify_card_updates, notify_support_replies, hide_balances)
  values (v_uid, p_notify_card_updates, p_notify_support_replies, p_hide_balances)
  on conflict (user_id) do update set
    notify_card_updates = excluded.notify_card_updates,
    notify_support_replies = excluded.notify_support_replies,
    hide_balances = excluded.hide_balances
  returning * into v_row;
  perform private.write_audit('profile.preferences_updated', 'profile', v_uid::text,
    jsonb_build_object('notify_card_updates', p_notify_card_updates,
                       'notify_support_replies', p_notify_support_replies,
                       'hide_balances', p_hide_balances));
  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- Contact details: the phone number can change; name and country follow the identity check.
-- ---------------------------------------------------------------------------
create or replace function public.update_my_phone(p_phone_number text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  perform private.require_onboarding_at_least(v_uid, 'completed');
  if p_phone_number is null or p_phone_number !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'invalid_phone' using errcode = 'P0001';
  end if;
  update public.profiles set phone_number = p_phone_number where id = v_uid;
  perform private.write_audit('profile.phone_changed', 'profile', v_uid::text, '{}'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- Security notices, recorded by the app after Supabase Auth confirms the change.
-- ---------------------------------------------------------------------------
create or replace function public.record_security_event(p_event text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_event not in ('password_changed', 'signed_out_everywhere') then
    raise exception 'invalid_event' using errcode = 'P0001';
  end if;
  if (select count(*) from public.notifications n
      where n.user_id = v_uid and n.notification_type = 'security'
        and n.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.notifications (user_id, title_key, message_key, params, notification_type)
  values (v_uid, 'notifications.' || p_event || '.title', 'notifications.' || p_event || '.body',
          '{}'::jsonb, 'security');
  perform private.write_audit('security.' || p_event, 'profile', v_uid::text, '{}'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- Card notifications from the card's event history
-- ---------------------------------------------------------------------------
create or replace function private.notify_on_card_event()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_card public.cards;
begin
  if new.event_type not in ('dispatched', 'delivered', 'activated', 'frozen', 'unfrozen') then
    return new;
  end if;
  select * into v_card from public.cards c where c.id = new.card_id;
  insert into public.notifications (user_id, title_key, message_key, params, notification_type)
  values (v_card.user_id, 'notifications.card_' || new.event_type || '.title',
          'notifications.card_' || new.event_type || '.body',
          jsonb_build_object('card_id', v_card.id, 'card_type', v_card.card_type, 'last4', v_card.last4),
          'card');
  return new;
end;
$$;
revoke all on function private.notify_on_card_event() from public;
create trigger card_events_notify after insert on public.card_events
  for each row execute function private.notify_on_card_event();

-- Card and support notifications respect the customer's choice; the others always arrive.
create or replace function private.respect_notification_preferences()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_pref public.user_preferences;
begin
  if new.notification_type not in ('card', 'support') then
    return new;
  end if;
  select * into v_pref from public.user_preferences p where p.user_id = new.user_id;
  if not found then
    return new;
  end if;
  if (new.notification_type = 'card' and not v_pref.notify_card_updates)
     or (new.notification_type = 'support' and not v_pref.notify_support_replies) then
    return null;  -- skipped, not stored
  end if;
  return new;
end;
$$;
revoke all on function private.respect_notification_preferences() from public;
create trigger notifications_respect_preferences before insert on public.notifications
  for each row execute function private.respect_notification_preferences();

-- ---------------------------------------------------------------------------
-- Support centre (customer side)
-- ---------------------------------------------------------------------------
create or replace function public.create_support_ticket(
  p_category               public.ticket_category,
  p_subject                text,
  p_description            text,
  p_related_transaction_id uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_id  uuid;
begin
  if v_uid is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  perform private.require_onboarding_at_least(v_uid, 'completed');
  if p_category is null
     or p_subject is null or char_length(btrim(p_subject)) not between 3 and 200
     or p_description is null or char_length(btrim(p_description)) not between 10 and 5000 then
    raise exception 'invalid_ticket' using errcode = 'P0001';
  end if;
  if p_related_transaction_id is not null then
    if p_category <> 'transaction_issue' then
      raise exception 'invalid_ticket' using errcode = 'P0001';
    end if;
    -- get_my_transaction returns a row only for the caller's own journals.
    if not exists (select 1 from public.get_my_transaction(p_related_transaction_id)) then
      raise exception 'transaction_not_found' using errcode = 'P0001';
    end if;
  end if;
  if (select count(*) from public.support_tickets t
      where t.user_id = v_uid and t.created_at > now() - interval '24 hours') >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.support_tickets (user_id, category, subject, description, related_transaction_id)
  values (v_uid, p_category, btrim(p_subject), btrim(p_description), p_related_transaction_id)
  returning id into v_id;
  perform private.write_audit('support.ticket_created', 'support_ticket', v_id::text,
    jsonb_build_object('category', p_category, 'related_transaction_id', p_related_transaction_id));
  return v_id;
end;
$$;

create or replace function public.reply_to_my_ticket(p_ticket_id uuid, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid    uuid := auth.uid();
  v_ticket public.support_tickets;
begin
  if v_uid is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_body is null or char_length(btrim(p_body)) not between 2 and 5000 then
    raise exception 'invalid_message' using errcode = 'P0001';
  end if;
  select * into v_ticket from public.support_tickets t
  where t.id = p_ticket_id and t.user_id = v_uid for update;
  if not found then
    raise exception 'ticket_not_found' using errcode = 'P0001';
  end if;
  if v_ticket.status = 'closed' then
    raise exception 'ticket_closed' using errcode = 'P0001';
  end if;
  if (select count(*) from public.support_ticket_messages m
      where m.author_id = v_uid and m.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.support_ticket_messages (ticket_id, author_id, body, is_staff)
  values (p_ticket_id, v_uid, btrim(p_body), false);
  -- A customer reply reopens a ticket that was waiting on them or marked resolved.
  update public.support_tickets set status = 'open'
  where id = p_ticket_id and status in ('waiting_on_customer', 'resolved');
  perform private.write_audit('support.customer_replied', 'support_ticket', p_ticket_id::text, '{}'::jsonb);
end;
$$;

-- Writes go through the functions above (customers) and admin_* (staff) only.
revoke insert, update on public.support_tickets from authenticated;
revoke insert on public.support_ticket_messages from authenticated;
drop policy tickets_create_own on public.support_tickets;
drop policy tickets_update_staff on public.support_tickets;
drop policy ticket_messages_create_own on public.support_ticket_messages;
drop policy ticket_messages_create_staff on public.support_ticket_messages;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke all on function public.update_my_preferences(boolean, boolean, boolean) from public, anon;
revoke all on function public.update_my_phone(text) from public, anon;
revoke all on function public.record_security_event(text) from public, anon;
revoke all on function public.create_support_ticket(public.ticket_category, text, text, uuid) from public, anon;
revoke all on function public.reply_to_my_ticket(uuid, text) from public, anon;
grant execute on function public.update_my_preferences(boolean, boolean, boolean) to authenticated;
grant execute on function public.update_my_phone(text) to authenticated;
grant execute on function public.record_security_event(text) to authenticated;
grant execute on function public.create_support_ticket(public.ticket_category, text, text, uuid) to authenticated;
grant execute on function public.reply_to_my_ticket(uuid, text) to authenticated;
