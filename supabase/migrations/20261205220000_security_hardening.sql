-- ============================================================================
-- Security hardening (review, 2026-12-05)
--
--  1. The phone number used for the sign-in code can't be changed by users.
--     A password-only session (before the phone code) has role "anon" in the
--     database, but Supabase Auth's own /auth/v1/user endpoint still accepts
--     it. Without this, someone with only the password could call
--     updateUser({ phone: <their phone> }), confirm the code on THEIR phone,
--     and then pass the phone step. So auth.users.phone / phone_change are
--     locked; an admin can still change them (see below).
--
--  2. Drivers are no longer approved automatically. A new "Driver" signup
--     gets role 'driver' with driver_status 'pending': it can sign in but
--     can't go online, so it never receives customers' names, phones or
--     addresses until an admin approves it:
--        update public.profiles set driver_status = 'approved' where id = '<user uuid>';
--     Existing drivers keep their current status.
-- ============================================================================


-- ── 1. Lock the sign-in phone number ────────────────────────────────────────
-- Admin override (SQL editor), in the same transaction as the change:
--   begin;
--   set local instasupply.allow_phone_change = 'on';
--   update auth.users set phone = '15555550123' where id = '<user uuid>';
--   commit;
create or replace function public.guard_auth_phone_change()
  returns trigger
  language plpgsql
  set search_path = ''
as $$
begin
  if coalesce(current_setting('instasupply.allow_phone_change', true), '') = 'on' then
    return new;
  end if;

  -- Starting a phone change (Auth stores the new number in phone_change and
  -- texts it a code) or completing one (phone itself changes).
  if (coalesce(new.phone_change, '') <> '' and new.phone_change is distinct from old.phone_change)
     or coalesce(new.phone, '') is distinct from coalesce(old.phone, '') then
    raise exception 'The sign-in phone number can''t be changed in the app. Contact support.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function public.guard_auth_phone_change() from public, anon, authenticated;

drop trigger if exists on_auth_user_phone_change on auth.users;
create trigger on_auth_user_phone_change
  before update of phone, phone_change on auth.users
  for each row execute function public.guard_auth_phone_change();


-- ── 2. New drivers wait for approval ────────────────────────────────────────
create or replace function public.handle_new_user()
  returns trigger
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_full_name     text    := nullif(trim(new.raw_user_meta_data ->> 'full_name'), '');
  v_phone         text    := nullif(trim(new.raw_user_meta_data ->> 'phone'), '');
  v_is_driver     boolean := coalesce(new.raw_user_meta_data ->> 'requested_role', '') = 'driver';
  v_role          text    := case when v_is_driver then 'driver' else 'customer' end;
  v_driver_status text    := case when v_is_driver then 'pending' end;
begin
  begin
    insert into public.profiles (id, full_name, phone, role, driver_status)
    values (new.id, v_full_name, v_phone, v_role, v_driver_status);
  exception when unique_violation then
    -- profiles.phone is UNIQUE. A phone already used by another account must
    -- not make the whole signup fail, so create the profile without it.
    insert into public.profiles (id, full_name, phone, role, driver_status)
    values (new.id, v_full_name, null, v_role, v_driver_status)
    on conflict (id) do nothing;
  end;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- A driver row must always have an explicit status: several functions treat a
-- NULL status as approved (coalesce(driver_status, 'approved')).
update public.profiles set driver_status = 'approved' where role = 'driver' and driver_status is null;
alter table public.profiles drop constraint if exists profiles_driver_status_required;
alter table public.profiles
  add constraint profiles_driver_status_required
  check (role <> 'driver' or driver_status is not null);
