-- ============================================================================
-- Sign in: email + password, THEN a phone code (OTP) — enforced server-side
--
-- Flow (Supabase Auth only):
--  1. signInWithPassword          → session P. Until step 3 its access token
--                                   has role "anon" (hook below), so it can't
--                                   read or change any user data.
--  2. signInWithOtp({ phone }) +  → a short-lived session O for the same user,
--     verifyOtp({ type: 'sms' })    proving the phone code (separate client).
--  3. complete_phone_verification(O.session_id), called with session P:
--     checks P was a password login and O an OTP login of the SAME user,
--     made in the last 10 minutes, never used before → marks P verified.
--     The app signs O out and refreshes P → role "authenticated".
--
-- Why it holds: every table policy and RPC already requires "authenticated"
-- (anon has no access). A stolen password alone stops at step 1; a phone
-- code alone (SIM swap) has no password session to upgrade.
--
-- Phone numbers: auth.users.phone (E.164 without "+") is filled from the
-- phone given at signup, and backfilled for existing users.
--
-- Hosted setup (Dashboard → Authentication): enable the Phone provider with
-- test phone numbers / OTPs, and enable Hooks → Customize Access Token →
-- public.custom_access_token_hook. Until the hook is on, logins work as
-- before (no code needed); once it is on, the code is required.
-- ============================================================================


-- ── 1. Sessions that passed the phone step ──────────────────────────────────
create table if not exists public.verified_sessions (
  session_id      uuid primary key,
  user_id         uuid not null references auth.users (id) on delete cascade,
  otp_session_id  uuid not null unique,  -- each phone-code login upgrades one session only
  verified_at     timestamptz not null default now()
);
create index if not exists verified_sessions_user_id_idx on public.verified_sessions (user_id);

alter table public.verified_sessions enable row level security;
revoke all on table public.verified_sessions from public, anon, authenticated;


-- ── 2. Access-token hook: role stays "anon" until the phone step ────────────
create or replace function public.custom_access_token_hook(event jsonb)
  returns jsonb
  language plpgsql
  stable
  set search_path = ''
as $$
declare
  v_claims  jsonb := event -> 'claims';
  v_session uuid;
begin
  if v_claims ->> 'role' = 'authenticated' then
    begin
      v_session := (v_claims ->> 'session_id')::uuid;
    exception when others then
      v_session := null;
    end;

    if v_session is null or not exists (
      select 1 from public.verified_sessions where session_id = v_session
    ) then
      v_claims := jsonb_set(v_claims, '{role}', '"anon"');
      v_claims := jsonb_set(v_claims, '{phone_verification}', '"required"');
    end if;
  end if;

  return jsonb_set(event, '{claims}', v_claims);
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
grant select on table public.verified_sessions to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from public, anon, authenticated;

-- RLS is on; let the auth server read it (it is not a Data API role).
drop policy if exists "Auth server reads verified sessions" on public.verified_sessions;
create policy "Auth server reads verified sessions"
  on public.verified_sessions for select to supabase_auth_admin
  using (true);


-- ── 3. complete_phone_verification(): upgrade the password session ──────────
-- Called with the password session P (role "anon" at this point, so it is
-- granted to anon; auth.uid() / session_id come from P's signed JWT).
create or replace function public.complete_phone_verification(p_otp_session_id uuid)
  returns boolean
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_session uuid;
  v_p       auth.sessions%rowtype;
  v_o       auth.sessions%rowtype;
begin
  begin
    v_session := (auth.jwt() ->> 'session_id')::uuid;
  exception when others then
    v_session := null;
  end;
  if v_uid is null or v_session is null or p_otp_session_id is null then
    raise exception 'Sign in with your email and password first' using errcode = '42501';
  end if;
  if v_session = p_otp_session_id then
    raise exception 'Phone verification failed' using errcode = '42501';
  end if;

  -- Already verified (e.g. a retry after a lost response).
  if exists (select 1 from public.verified_sessions where session_id = v_session) then
    return true;
  end if;

  select * into v_p from auth.sessions where id = v_session and user_id = v_uid;
  select * into v_o from auth.sessions where id = p_otp_session_id and user_id = v_uid;

  if v_p.id is null or v_o.id is null
     -- P: an email + password login
     or not exists (select 1 from auth.mfa_amr_claims
                     where session_id = v_p.id and authentication_method = 'password')
     -- O: a phone-code login, fresh, after P
     or not exists (select 1 from auth.mfa_amr_claims
                     where session_id = v_o.id and authentication_method = 'otp')
     or v_o.created_at < now() - interval '10 minutes'
     or v_o.created_at < v_p.created_at
     or exists (select 1 from public.verified_sessions where otp_session_id = v_o.id) then
    raise exception 'Phone verification failed' using errcode = '42501';
  end if;

  insert into public.verified_sessions (session_id, user_id, otp_session_id)
  values (v_session, v_uid, v_o.id);
  return true;
end;
$$;

revoke execute on function public.complete_phone_verification(uuid) from public;
grant execute on function public.complete_phone_verification(uuid) to anon, authenticated;


-- ── 4. auth.users.phone from the signup phone ───────────────────────────────
-- Supabase Auth stores phones as E.164 digits without "+". A phone already on
-- another account is left out (signup must not fail); that user can't pass
-- the phone step until it is fixed.
create or replace function public.set_auth_phone_from_metadata()
  returns trigger
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_phone text := regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '[^0-9]', '', 'g');
begin
  if coalesce(new.phone, '') = '' and length(v_phone) between 8 and 15
     and not exists (select 1 from auth.users where phone = v_phone) then
    new.phone := v_phone;
  end if;
  return new;
end;
$$;

revoke execute on function public.set_auth_phone_from_metadata() from public, anon, authenticated;

drop trigger if exists on_auth_user_phone on auth.users;
create trigger on_auth_user_phone
  before insert on auth.users
  for each row execute function public.set_auth_phone_from_metadata();

-- Existing users: phone from their profile (or signup metadata).
with candidates as (
  select u.id,
         regexp_replace(coalesce(nullif(p.phone, ''), u.raw_user_meta_data ->> 'phone', ''), '[^0-9]', '', 'g') as phone
    from auth.users u
    left join public.profiles p on p.id = u.id
   where coalesce(u.phone, '') = ''
),
unique_phones as (
  select c.id, c.phone
    from candidates c
   where length(c.phone) between 8 and 15
     and not exists (select 1 from auth.users x where x.phone = c.phone)
     and (select count(*) from candidates c2 where c2.phone = c.phone) = 1
)
update auth.users u
   set phone = up.phone
  from unique_phones up
 where u.id = up.id;
