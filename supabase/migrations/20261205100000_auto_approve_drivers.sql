-- ============================================================================
-- Demo: auto-approve drivers at signup
--
-- For now, choosing "Driver" on the signup screen creates a driver account
-- straight away (role = 'driver', driver_status = 'approved') — no admin step.
--
-- The role is still decided HERE, on the server, by the signup trigger. Users
-- still cannot change role / driver_status afterwards (column grants + the
-- guard_profile_update trigger are unchanged), and only the two known values
-- are accepted from signup metadata.
--
-- To go back to admin approval later, re-create handle_new_user() from
-- 20261203190000_driver_applications.sql (driver → customer + 'pending').
-- ============================================================================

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
  v_driver_status text    := case when v_is_driver then 'approved' end;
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


-- Applicants who signed up as drivers before this change were left pending;
-- approve them too so every driver signup behaves the same.
update public.profiles
   set role = 'driver', driver_status = 'approved'
 where driver_status = 'pending';
