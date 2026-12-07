-- Amana · Phase 3 · Onboarding steps
-- Each step function moves onboarding_status forward only, and only from the step before it,
-- so the client cannot skip identity or terms. Customers cannot write onboarding_status directly
-- (no column grant); these functions are the only way it changes.

insert into public.app_settings (key, value) values ('terms_version', '"2026-12-demo"'::jsonb)
on conflict (key) do nothing;

create or replace function private.onboarding_status_of(p_user_id uuid)
returns public.onboarding_status language sql stable security definer set search_path = '' as $$
  select p.onboarding_status from public.profiles p where p.id = p_user_id;
$$;

create or replace function private.require_onboarding_at_least(p_user_id uuid, p_min public.onboarding_status)
returns public.onboarding_status language plpgsql stable security definer set search_path = '' as $$
declare v_status public.onboarding_status;
begin
  v_status := private.onboarding_status_of(p_user_id);
  if v_status is null then
    raise exception 'profile_not_found' using errcode = 'P0001';
  end if;
  if v_status < p_min then
    raise exception 'onboarding_out_of_order: at %, needs %', v_status, p_min using errcode = 'P0001';
  end if;
  return v_status;
end;
$$;

-- Step 4: called after the email link is opened (or on any later visit).
create or replace function public.onboarding_mark_email_verified()
returns public.onboarding_status
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_confirmed timestamptz;
begin
  if v_uid is null then raise exception 'unauthenticated' using errcode = '42501'; end if;
  select u.email_confirmed_at into v_confirmed from auth.users u where u.id = v_uid;
  if v_confirmed is not null then
    update public.profiles set onboarding_status = 'email_verified'
    where id = v_uid and onboarding_status = 'started';
  end if;
  return private.onboarding_status_of(v_uid);
end;
$$;

-- Step 5: personal information. Editable again later without moving the status back.
create or replace function public.onboarding_save_personal_info(p_full_name text, p_phone_number text, p_country char(2))
returns public.onboarding_status
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'unauthenticated' using errcode = '42501'; end if;
  perform private.require_onboarding_at_least(v_uid, 'email_verified');
  if p_full_name is null or char_length(trim(p_full_name)) not between 2 and 200 then
    raise exception 'invalid_full_name' using errcode = 'P0001';
  end if;
  if p_phone_number is null or p_phone_number !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'invalid_phone_number' using errcode = 'P0001';
  end if;
  if p_country is null or p_country !~ '^[A-Z]{2}$' then
    raise exception 'invalid_country' using errcode = 'P0001';
  end if;
  update public.profiles
  set full_name = trim(p_full_name), phone_number = p_phone_number, country = p_country,
      onboarding_status = case when onboarding_status = 'email_verified' then 'personal_info_completed' else onboarding_status end
  where id = v_uid;
  return private.onboarding_status_of(v_uid);
end;
$$;

-- Step 6: identity. SIMULATED in the MVP: the outcome is "simulated_pass", never "verified".
create or replace function public.onboarding_submit_identity()
returns public.onboarding_status
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'unauthenticated' using errcode = '42501'; end if;
  perform private.require_onboarding_at_least(v_uid, 'personal_info_completed');
  if not exists (select 1 from public.identity_checks c where c.user_id = v_uid and c.status = 'simulated_pass') then
    insert into public.identity_checks (user_id, provider, status, provider_reference)
    values (v_uid, 'simulated', 'simulated_pass', 'SIM-KYC-' || replace(gen_random_uuid()::text, '-', ''));
    perform private.write_audit('identity.simulated_check', 'profile', v_uid::text, '{}'::jsonb, v_uid, 'customer');
  end if;
  update public.profiles set onboarding_status = 'identity_simulated'
  where id = v_uid and onboarding_status < 'identity_simulated';
  return private.onboarding_status_of(v_uid);
end;
$$;

-- Step 7: terms and privacy. The version must be the one currently published.
create or replace function public.onboarding_accept_terms(p_version text)
returns public.onboarding_status
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_current text;
begin
  if v_uid is null then raise exception 'unauthenticated' using errcode = '42501'; end if;
  perform private.require_onboarding_at_least(v_uid, 'identity_simulated');
  select s.value #>> '{}' into v_current from public.app_settings s where s.key = 'terms_version';
  if p_version is distinct from v_current then
    raise exception 'terms_version_mismatch' using errcode = 'P0001';
  end if;
  update public.profiles
  set terms_version = p_version, terms_accepted_at = now(),
      onboarding_status = case when onboarding_status < 'terms_accepted' then 'terms_accepted' else onboarding_status end
  where id = v_uid;
  perform private.write_audit('terms.accepted', 'profile', v_uid::text, jsonb_build_object('version', p_version), v_uid, 'customer');
  return private.onboarding_status_of(v_uid);
end;
$$;

-- Step 8: server only. Opens the demo wallets and adds the one-off demo funding. Idempotent.
create or replace function public.complete_onboarding(p_user_id uuid)
returns public.onboarding_status
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_onboarding_at_least(p_user_id, 'terms_accepted');
  perform public.open_demo_wallets(p_user_id);
  perform public.post_demo_deposit(p_user_id, 'NGN', 50000000, 'welcome-' || p_user_id::text);
  update public.profiles set onboarding_status = 'completed'
  where id = p_user_id and onboarding_status <> 'completed';
  return private.onboarding_status_of(p_user_id);
end;
$$;

revoke all on function private.onboarding_status_of(uuid), private.require_onboarding_at_least(uuid, public.onboarding_status) from public;
revoke all on function public.onboarding_mark_email_verified(), public.onboarding_save_personal_info(text, text, char),
  public.onboarding_submit_identity(), public.onboarding_accept_terms(text) from public, anon;
grant execute on function public.onboarding_mark_email_verified(), public.onboarding_save_personal_info(text, text, char),
  public.onboarding_submit_identity(), public.onboarding_accept_terms(text) to authenticated;
revoke all on function public.complete_onboarding(uuid) from public, anon, authenticated;
grant execute on function public.complete_onboarding(uuid) to service_role;

-- The published terms version is shown on the terms screen before sign-in completes.
create or replace function public.current_terms_version()
returns text language sql stable security definer set search_path = '' as $$
  select s.value #>> '{}' from public.app_settings s where s.key = 'terms_version';
$$;
revoke all on function public.current_terms_version() from public;
grant execute on function public.current_terms_version() to anon, authenticated;
