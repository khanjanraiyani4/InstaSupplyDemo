-- ============================================================================
-- Driver location in the background / after the app is closed
--
-- The driver's phone keeps reporting its position from native code (Android
-- foreground service, iOS background location) even when the app is in the
-- background or has been swiped away — when the JavaScript app and its
-- Supabase session aren't running. Native code can't refresh the user's
-- session safely (refresh tokens rotate; two refreshers revoke each other),
-- so it uses a dedicated, narrow credential instead:
--
--  * start_location_sharing()   signed-in driver → a random tracking token
--                               (valid 12 h). Only its SHA-256 hash is stored.
--  * update_driver_location_with_token(token, lat, lng)
--                               callable with just the anon key. It can do one
--                               thing: move THAT driver's map position. Returns
--                               false when sharing should stop (token unknown /
--                               expired, driver offline with no active
--                               delivery), and the phone then stops tracking.
--  * stop_location_sharing()    revokes the token (going offline, logout).
--
-- Writes closer than 9 s apart are skipped server-side, matching the app's
-- 10 s upload interval, so a misbehaving client can't flood Realtime.
-- ============================================================================


create table if not exists public.driver_tracking_tokens (
  driver_id  uuid primary key references public.profiles (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- Only the security-definer functions below touch this table.
alter table public.driver_tracking_tokens enable row level security;
revoke all on table public.driver_tracking_tokens from public, anon, authenticated;


create or replace function public.tracking_token_hash(p_token text)
  returns text
  language sql
  immutable
  set search_path = ''
as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
$$;

revoke execute on function public.tracking_token_hash(text) from public, anon, authenticated;


-- ── start_location_sharing(): issue (or replace) the driver's token ─────────
create or replace function public.start_location_sharing()
  returns jsonb
  language plpgsql
  volatile
  security definer
  set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_token   text;
  v_expires timestamptz := now() + interval '12 hours';
begin
  if v_uid is null or not exists (
    select 1 from public.profiles
     where id = v_uid and role = 'driver' and driver_status = 'approved'
  ) then
    raise exception 'Only drivers can share a location' using errcode = '42501';
  end if;

  -- 244 random bits (two v4 UUIDs, dashes removed).
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

  insert into public.driver_tracking_tokens (driver_id, token_hash, expires_at)
  values (v_uid, public.tracking_token_hash(v_token), v_expires)
  on conflict (driver_id) do update
     set token_hash = excluded.token_hash,
         expires_at = excluded.expires_at,
         created_at = now();

  return jsonb_build_object('token', v_token, 'expires_at', v_expires);
end;
$$;

revoke execute on function public.start_location_sharing() from public, anon;
grant execute on function public.start_location_sharing() to authenticated;


-- ── stop_location_sharing(): revoke the caller's token ──────────────────────
create or replace function public.stop_location_sharing()
  returns void
  language plpgsql
  security definer
  set search_path = ''
as $$
begin
  delete from public.driver_tracking_tokens where driver_id = auth.uid();
end;
$$;

revoke execute on function public.stop_location_sharing() from public, anon;
grant execute on function public.stop_location_sharing() to authenticated;


-- ── update_driver_location_with_token(): position from native code ──────────
-- Returns true = keep sharing, false = stop (the phone stops tracking).
create or replace function public.update_driver_location_with_token(
  p_token     text,
  p_latitude  double precision,
  p_longitude double precision
)
  returns boolean
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_driver uuid;
begin
  if p_token is null or length(p_token) <> 64 then
    return false;
  end if;

  select t.driver_id into v_driver
    from public.driver_tracking_tokens t
    join public.profiles p on p.id = t.driver_id
   where t.token_hash = public.tracking_token_hash(p_token)
     and t.expires_at > now()
     and p.role = 'driver'
     and p.driver_status = 'approved';
  if v_driver is null then
    return false;
  end if;

  -- Nothing to share: offline and no delivery in progress.
  if not exists (select 1 from public.profiles where id = v_driver and is_online)
     and not exists (
       select 1 from public.deliveries
        where driver_id = v_driver and status in ('assigned', 'picked_up', 'in_transit')
     ) then
    delete from public.driver_tracking_tokens where driver_id = v_driver;
    return false;
  end if;

  if p_latitude is null or p_longitude is null
     or p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then
    raise exception 'Invalid coordinates' using errcode = '22023';
  end if;

  insert into public.driver_locations (driver_id, latitude, longitude, updated_at)
  values (v_driver, p_latitude, p_longitude, now())
  on conflict (driver_id) do update
     set latitude = excluded.latitude, longitude = excluded.longitude, updated_at = now()
   where public.driver_locations.updated_at < now() - interval '9 seconds';

  return true;
end;
$$;

revoke execute on function public.update_driver_location_with_token(text, double precision, double precision)
  from public;
grant execute on function public.update_driver_location_with_token(text, double precision, double precision)
  to anon, authenticated;
