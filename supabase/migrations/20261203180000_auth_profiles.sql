-- ============================================================================
-- Auth ↔ profiles wiring
--
--  * Every new auth user gets a `profiles` row automatically (trigger below).
--  * Self-registration ALWAYS creates a `customer`. Any `role` the client puts
--    in signup metadata is ignored.
--  * Drivers are admin-approved: an admin promotes an existing account from the
--    Supabase dashboard / SQL editor (runs as `postgres`) or from a trusted
--    backend using the service-role key:
--
--        update public.profiles set role = 'driver' where id = '<user uuid>';
--
--    Signed-in users cannot change their own role (column grants + trigger).
-- ============================================================================


-- ── 1. Table privileges on profiles ─────────────────────────────────────────
-- The remote schema granted `authenticated` no SELECT/UPDATE at all, so RLS
-- policies could never match and every profile read failed with
-- "permission denied". Grant only what the app needs; RLS still applies.
revoke all on table public.profiles from anon;
revoke all on table public.profiles from authenticated;

grant select on table public.profiles to authenticated;
-- Column-level: users may edit their name and phone, never id/role/timestamps.
grant update (full_name, phone) on table public.profiles to authenticated;

grant all on table public.profiles to service_role;


-- ── 2. RLS policies on profiles ─────────────────────────────────────────────
-- Profiles are created by the trigger (security definer), so clients no
-- longer need — and should not have — an INSERT path.
drop policy if exists "Users can insert own customer profile" on public.profiles;

-- Recreated unchanged in intent; role changes are blocked by the column grant
-- above and the guard trigger below.
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- "Users can view own profile" (select, id = auth.uid()) is kept as-is.


-- ── 3. Guard: only admins can change a role ─────────────────────────────────
-- Defence in depth in case the column grant is ever widened. Requests from the
-- app run as `anon`/`authenticated`; the dashboard runs as `postgres` and the
-- service-role key as `service_role`, which stay allowed.
create or replace function public.guard_profile_update()
  returns trigger
  language plpgsql
  set search_path = ''
as $$
begin
  if new.role is distinct from old.role
     and current_user in ('anon', 'authenticated') then
    raise exception 'Only an admin can change a user role'
      using errcode = '42501';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.guard_profile_update() from public, anon, authenticated;

drop trigger if exists guard_profile_update on public.profiles;
create trigger guard_profile_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();


-- ── 4. Auto-create a profile for every new auth user ────────────────────────
create or replace function public.handle_new_user()
  returns trigger
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_full_name text := nullif(trim(new.raw_user_meta_data ->> 'full_name'), '');
  v_phone     text := nullif(trim(new.raw_user_meta_data ->> 'phone'), '');
begin
  begin
    insert into public.profiles (id, full_name, phone, role)
    values (new.id, v_full_name, v_phone, 'customer');
  exception when unique_violation then
    -- profiles.phone is UNIQUE. A phone already used by another account must
    -- not make the whole signup fail ("Database error saving new user"), so
    -- create the profile without it; the user can set it later.
    insert into public.profiles (id, full_name, phone, role)
    values (new.id, v_full_name, null, 'customer')
    on conflict (id) do nothing;
  end;

  return new;
end;
$$;

-- Only the auth trigger should ever run this.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ── 5. Backfill users that signed up before the trigger existed ─────────────
insert into public.profiles (id, full_name, role)
select u.id,
       nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
       'customer'
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);


-- ── 6. Remove TRUNCATE from client roles ────────────────────────────────────
-- The remote schema granted TRUNCATE to anon/authenticated on every public
-- table. TRUNCATE bypasses RLS entirely, so client roles must never hold it.
revoke truncate on all tables in schema public from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke truncate on tables from anon, authenticated;
