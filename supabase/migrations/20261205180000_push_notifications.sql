-- ============================================================================
-- Push notifications (Firebase Cloud Messaging)
--
--  Customer                                  Driver
--   * order confirmed (paid)                  * new delivery assigned
--   * driver assigned                         * delivery cancelled
--   * order picked up / on the way
--   * driver almost there (≤ 500 m)
--   * order delivered
--
-- How it works:
--  1. Triggers on orders / deliveries / driver_locations write a row to
--     public.notifications (the outbox — also an in-app history later).
--  2. A trigger on notifications calls the send-push Edge Function through
--     pg_net (asynchronous, after commit; it never slows or breaks the
--     driver's / payment transaction).
--  3. send-push sends it with FCM to every device the user is signed in on
--     (public.push_tokens) and marks it sent. Android shows it in all three
--     app states: foreground (app displays it), background and closed (the
--     system shows it).
--
-- Configuration (set once, values never in source control):
--   Vault secrets  push_project_url       https://<ref>.supabase.co
--                  push_webhook_secret    random string, same as the Edge
--                                         Function secret PUSH_WEBHOOK_SECRET
--   Function secret FCM_SERVICE_ACCOUNT   Firebase service-account JSON
-- Until they are set, notifications are queued but not sent.
--
-- Security: devices register tokens only through register_push_token();
-- nobody can read other users' tokens or notifications; sending needs the
-- webhook secret.
-- ============================================================================

create extension if not exists pg_net with schema extensions;


-- ── 1. Device tokens ────────────────────────────────────────────────────────
create table if not exists public.push_tokens (
  token      text primary key check (length(token) between 20 and 4096),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  platform   text not null check (platform in ('android', 'ios')),
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user_id_idx on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;
revoke all on table public.push_tokens from public, anon, authenticated;


-- Registers this device for the signed-in user. A device that signs in to a
-- different account moves to that account (one token = one device).
create or replace function public.register_push_token(p_token text, p_platform text)
  returns void
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_token is null or length(p_token) not between 20 and 4096 then
    raise exception 'Invalid push token' using errcode = '22023';
  end if;
  if p_platform not in ('android', 'ios') then
    raise exception 'Invalid platform' using errcode = '22023';
  end if;

  insert into public.push_tokens (token, user_id, platform, updated_at)
  values (p_token, v_uid, p_platform, now())
  on conflict (token) do update
     set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();

  -- Keep the 10 most recent devices per user.
  delete from public.push_tokens
   where user_id = v_uid
     and token not in (
       select token from public.push_tokens where user_id = v_uid order by updated_at desc limit 10
     );
end;
$$;

-- Signing out: this device stops getting the user's notifications.
create or replace function public.unregister_push_token(p_token text)
  returns void
  language plpgsql
  security definer
  set search_path = ''
as $$
begin
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
end;
$$;

revoke execute on function public.register_push_token(text, text) from public, anon;
revoke execute on function public.unregister_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;


-- ── 2. Notifications (outbox / history) ─────────────────────────────────────
create table if not exists public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null,
  title      text not null,
  body       text not null,
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  sent_at    timestamptz,
  attempts   integer not null default 0,
  last_error text
);
create index if not exists notifications_user_id_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
revoke all on table public.notifications from public, anon, authenticated;
grant select on table public.notifications to authenticated;

drop policy if exists "Users can view own notifications" on public.notifications;
create policy "Users can view own notifications"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));


-- Queues one notification. Internal.
create or replace function public.queue_notification(
  p_user_id uuid, p_kind text, p_title text, p_body text, p_data jsonb
)
  returns void
  language plpgsql
  security definer
  set search_path = ''
as $$
begin
  if p_user_id is null then
    return;
  end if;
  insert into public.notifications (user_id, kind, title, body, data)
  values (p_user_id, p_kind, p_title, p_body, coalesce(p_data, '{}'::jsonb) || jsonb_build_object('kind', p_kind));
end;
$$;

revoke execute on function public.queue_notification(uuid, text, text, text, jsonb) from public, anon, authenticated;


-- ── 3. Send: notifications row → send-push Edge Function (pg_net) ───────────
create or replace function public.dispatch_notification()
  returns trigger
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_url    text;
  v_secret text;
begin
  begin
    select decrypted_secret into v_url    from vault.decrypted_secrets where name = 'push_project_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_webhook_secret';
    if v_url is null or v_secret is null then
      return null; -- not configured yet: stays queued
    end if;

    perform net.http_post(
      url     := rtrim(v_url, '/') || '/functions/v1/send-push',
      body    := jsonb_build_object('id', new.id),
      headers := jsonb_build_object(
                   'Content-Type', 'application/json',
                   'Authorization', 'Bearer ' || v_secret),
      timeout_milliseconds := 10000
    );
  exception when others then
    -- Never let a notification problem fail the order / delivery update.
    raise warning 'dispatch_notification % failed: %', new.id, sqlerrm;
  end;
  return null;
end;
$$;

revoke execute on function public.dispatch_notification() from public, anon, authenticated;

drop trigger if exists on_notification_created on public.notifications;
create trigger on_notification_created
  after insert on public.notifications
  for each row execute function public.dispatch_notification();


-- ── 4. Events ───────────────────────────────────────────────────────────────
-- "#1A2B3C4D", as the app shows it (shortOrderId).
create or replace function public.short_order_ref(p_order_id uuid)
  returns text
  language sql
  immutable
  set search_path = ''
as $$
  select '#' || upper(left(p_order_id::text, 8));
$$;

create or replace function public.first_name_of(p_user_id uuid)
  returns text
  language sql
  stable
  security definer
  set search_path = ''
as $$
  select coalesce(nullif(split_part(trim(full_name), ' ', 1), ''), 'Your driver')
    from public.profiles where id = p_user_id;
$$;

revoke execute on function public.first_name_of(uuid) from public, anon, authenticated;


-- Order paid → customer.
create or replace function public.notify_order_change()
  returns trigger
  language plpgsql
  security definer
  set search_path = ''
as $$
begin
  if new.status = 'paid' and (tg_op = 'INSERT' or old.status is distinct from 'paid') then
    perform public.queue_notification(
      new.customer_id, 'order_confirmed',
      'Order confirmed',
      'Payment received for order ' || public.short_order_ref(new.id) || '. We''re finding a driver now.',
      jsonb_build_object('role', 'customer', 'order_id', new.id)
    );
  end if;
  return null;
end;
$$;

revoke execute on function public.notify_order_change() from public, anon, authenticated;

drop trigger if exists on_order_notify on public.orders;
create trigger on_order_notify
  after insert or update of status on public.orders
  for each row execute function public.notify_order_change();


-- Delivery assigned / picked up / delivered / cancelled → customer, driver.
create or replace function public.notify_delivery_change()
  returns trigger
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_customer uuid;
  v_ref      text := public.short_order_ref(new.order_id);
  v_driver   text := public.first_name_of(new.driver_id);
  v_data     jsonb := jsonb_build_object('order_id', new.order_id, 'delivery_id', new.id);
begin
  select customer_id into v_customer from public.orders where id = new.order_id;

  -- A driver was assigned (dispatch picks the driver; it is their job now).
  if new.driver_id is not null and new.status = 'assigned'
     and (tg_op = 'INSERT' or old.driver_id is distinct from new.driver_id) then
    perform public.queue_notification(
      new.driver_id, 'delivery_assigned',
      'New delivery assigned',
      'Order ' || v_ref || ': pick up at ' || coalesce(new.pickup_name, 'the depot')
        || coalesce(', deliver to ' || new.dropoff_address, '') || '.',
      v_data || jsonb_build_object('role', 'driver')
    );
    perform public.queue_notification(
      v_customer, 'driver_assigned',
      'Driver assigned',
      v_driver || ' accepted order ' || v_ref || ' and is heading to pick it up.',
      v_data || jsonb_build_object('role', 'customer')
    );
  end if;

  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.status = 'picked_up' then
      perform public.queue_notification(
        v_customer, 'order_picked_up',
        'Your order is on the way',
        v_driver || ' picked up order ' || v_ref || ' and is driving to your jobsite.',
        v_data || jsonb_build_object('role', 'customer')
      );
    elsif new.status = 'delivered' then
      perform public.queue_notification(
        v_customer, 'order_delivered',
        'Order delivered',
        'Order ' || v_ref || ' has been delivered. Thanks for ordering with InstaSupply!',
        v_data || jsonb_build_object('role', 'customer')
      );
    elsif new.status = 'cancelled' and old.driver_id is not null then
      perform public.queue_notification(
        old.driver_id, 'delivery_cancelled',
        'Delivery cancelled',
        'Order ' || v_ref || ' was cancelled. You don''t need to deliver it.',
        v_data || jsonb_build_object('role', 'driver')
      );
    end if;
  end if;
  return null;
end;
$$;

revoke execute on function public.notify_delivery_change() from public, anon, authenticated;

drop trigger if exists on_delivery_notify on public.deliveries;
create trigger on_delivery_notify
  after insert or update of status, driver_id on public.deliveries
  for each row execute function public.notify_delivery_change();


-- Driver within 500 m of the drop-off → customer, once per delivery.
alter table public.deliveries add column if not exists nearby_notified_at timestamptz;

create or replace function public.notify_driver_nearby()
  returns trigger
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  d record;
begin
  for d in
    select dl.id, dl.order_id, o.customer_id
      from public.deliveries dl
      join public.orders o on o.id = dl.order_id
     where dl.driver_id = new.driver_id
       and dl.status in ('picked_up', 'in_transit')
       and dl.nearby_notified_at is null
       and dl.dropoff_latitude is not null
       and dl.dropoff_longitude is not null
       -- haversine, metres
       and 2 * 6371000 * asin(sqrt(
             power(sin(radians(dl.dropoff_latitude - new.latitude) / 2), 2)
             + cos(radians(new.latitude)) * cos(radians(dl.dropoff_latitude))
               * power(sin(radians(dl.dropoff_longitude - new.longitude) / 2), 2)
           )) <= 500
  loop
    update public.deliveries set nearby_notified_at = now() where id = d.id;
    perform public.queue_notification(
      d.customer_id, 'driver_nearby',
      'Your driver is almost there',
      public.first_name_of(new.driver_id) || ' is less than 500 m from your delivery pin with order '
        || public.short_order_ref(d.order_id) || '.',
      jsonb_build_object('role', 'customer', 'order_id', d.order_id, 'delivery_id', d.id)
    );
  end loop;
  return null;
end;
$$;

revoke execute on function public.notify_driver_nearby() from public, anon, authenticated;

drop trigger if exists on_driver_location_nearby on public.driver_locations;
create trigger on_driver_location_nearby
  after insert or update of latitude, longitude on public.driver_locations
  for each row execute function public.notify_driver_nearby();
