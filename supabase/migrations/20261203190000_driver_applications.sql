-- ============================================================================
-- Driver applications at signup
--
-- The signup screen lets users choose Customer or Driver. Choosing Driver does
-- NOT grant the driver role: the account is created as a customer with
-- driver_status = 'pending', and an admin approves it from the dashboard /
-- SQL editor (runs as `postgres`) or a trusted backend (service-role key):
--
--     update public.profiles
--        set role = 'driver', driver_status = 'approved'
--      where id = '<user uuid>';
--
--     -- or reject:
--     update public.profiles set driver_status = 'rejected' where id = '<user uuid>';
--
-- Users cannot change role or driver_status themselves (column grants allow
-- only full_name / phone, and the guard trigger blocks both columns).
-- ============================================================================


-- ── 1. Application status column ────────────────────────────────────────────
-- null = never applied, 'pending' = waiting for an admin,
-- 'approved' = driver, 'rejected' = application declined.
alter table public.profiles
  add column if not exists driver_status text;

alter table public.profiles
  drop constraint if exists profiles_driver_status_check;
alter table public.profiles
  add constraint profiles_driver_status_check
  check (driver_status in ('pending', 'approved', 'rejected'));

-- Existing drivers were approved by an admin already.
update public.profiles
   set driver_status = 'approved'
 where role = 'driver' and driver_status is null;


-- ── 2. Signup trigger: record a driver application, never grant the role ────
create or replace function public.handle_new_user()
  returns trigger
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_full_name     text := nullif(trim(new.raw_user_meta_data ->> 'full_name'), '');
  v_phone         text := nullif(trim(new.raw_user_meta_data ->> 'phone'), '');
  v_driver_status text := case
                            when new.raw_user_meta_data ->> 'requested_role' = 'driver'
                            then 'pending'
                          end;
begin
  begin
    insert into public.profiles (id, full_name, phone, role, driver_status)
    values (new.id, v_full_name, v_phone, 'customer', v_driver_status);
  exception when unique_violation then
    -- profiles.phone is UNIQUE. A phone already used by another account must
    -- not make the whole signup fail, so create the profile without it.
    insert into public.profiles (id, full_name, phone, role, driver_status)
    values (new.id, v_full_name, null, 'customer', v_driver_status)
    on conflict (id) do nothing;
  end;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;


-- ── 3. Guard: only admins can change role or driver_status ──────────────────
create or replace function public.guard_profile_update()
  returns trigger
  language plpgsql
  set search_path = ''
as $$
begin
  if (new.role is distinct from old.role
      or new.driver_status is distinct from old.driver_status)
     and current_user in ('anon', 'authenticated') then
    raise exception 'Only an admin can change a user role or driver status'
      using errcode = '42501';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.guard_profile_update() from public, anon, authenticated;
