-- ============================================================================
-- Driver app: availability, automatic dispatch, delivery actions, live GPS
--
--  * profiles.is_online            drivers go online/offline (set_driver_online)
--  * deliveries pickup / dropoff   where to collect and where to deliver
--  * paid order  → delivery row    created by a trigger, then auto-assigned to
--                                  an online driver (fewest active deliveries,
--                                  max 3 each). Pending ones are assigned when
--                                  a driver comes online or frees up.
--  * update_delivery_status()      Picked up / Delivered, by the assigned driver
--  * update_driver_location()      driver GPS → driver_locations (Realtime
--                                  streams it to the customer, RLS-filtered)
--  * get_driver_dashboard()        everything the driver app shows, in one call
--
-- Clients get NO direct write access to deliveries / driver_locations /
-- is_online: every change goes through these security-definer functions,
-- which check the caller is an approved driver and owns the delivery.
-- ============================================================================


-- ── 1. Driver availability ──────────────────────────────────────────────────
alter table public.profiles
  add column if not exists is_online boolean not null default false;


-- ── 2. Pickup and drop-off on each delivery ─────────────────────────────────
-- Products have no supplier location yet, so every delivery is collected from
-- one demo depot (column defaults below). Drop-off coordinates are filled in by
-- the delivery-route Edge Function (Google Geocoding) when it is configured.
alter table public.deliveries
  add column if not exists pickup_name       text,
  add column if not exists pickup_address    text,
  add column if not exists pickup_latitude   double precision,
  add column if not exists pickup_longitude  double precision,
  add column if not exists dropoff_address   text,
  add column if not exists dropoff_latitude  double precision,
  add column if not exists dropoff_longitude double precision,
  add column if not exists cancelled_at      timestamptz;

alter table public.deliveries
  alter column pickup_name      set default 'InstaSupply Depot (demo)',
  alter column pickup_address   set default '40 Bermondsey Rd, East York, ON M4B 1Z6',
  alter column pickup_latitude  set default 43.7093,
  alter column pickup_longitude set default -79.3122;

update public.deliveries d
   set pickup_name      = coalesce(d.pickup_name, 'InstaSupply Depot (demo)'),
       pickup_address   = coalesce(d.pickup_address, '40 Bermondsey Rd, East York, ON M4B 1Z6'),
       pickup_latitude  = coalesce(d.pickup_latitude, 43.7093),
       pickup_longitude = coalesce(d.pickup_longitude, -79.3122),
       dropoff_address  = coalesce(d.dropoff_address, o.delivery_address)
  from public.orders o
 where o.id = d.order_id;

create index if not exists deliveries_driver_id_idx on public.deliveries (driver_id);
create index if not exists deliveries_pending_idx   on public.deliveries (created_at) where status = 'pending';

alter table public.driver_locations drop constraint if exists driver_locations_coords_check;
alter table public.driver_locations
  add constraint driver_locations_coords_check
  check (latitude between -90 and 90 and longitude between -180 and 180);


-- ── 3. Dispatch: assign pending deliveries to online drivers ────────────────
create or replace function public.assign_pending_deliveries()
  returns void
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_delivery_id uuid;
  v_order_id    uuid;
  v_driver_id   uuid;
begin
  -- One dispatcher at a time, so two calls can't give a driver too many jobs.
  perform pg_advisory_xact_lock(hashtext('instasupply.assign_pending_deliveries'));

  loop
    select d.id, d.order_id
      into v_delivery_id, v_order_id
      from public.deliveries d
      join public.orders o on o.id = d.order_id
     where d.status = 'pending'
       and d.driver_id is null
       and o.status = 'paid'
     order by d.created_at
     limit 1;
    exit when not found;

    select p.id
      into v_driver_id
      from public.profiles p
      left join lateral (
        select count(*) as active
          from public.deliveries x
         where x.driver_id = p.id
           and x.status in ('assigned', 'picked_up', 'in_transit')
      ) a on true
     where p.role = 'driver'
       and coalesce(p.driver_status, 'approved') = 'approved'
       and p.is_online
       and a.active < 3
     order by a.active, random()
     limit 1;
    exit when v_driver_id is null;

    update public.deliveries
       set driver_id = v_driver_id, status = 'assigned', assigned_at = now()
     where id = v_delivery_id;

    update public.orders
       set status = 'assigned', updated_at = now()
     where id = v_order_id and status = 'paid';
  end loop;
end;
$$;

revoke execute on function public.assign_pending_deliveries() from public, anon, authenticated;


-- ── 4. Order paid → create the delivery; order cancelled → cancel it ────────
create or replace function public.handle_order_status_change()
  returns trigger
  language plpgsql
  security definer
  set search_path = ''
as $$
begin
  if new.status = 'paid' and (tg_op = 'INSERT' or old.status is distinct from 'paid') then
    insert into public.deliveries (order_id, status, dropoff_address)
    values (new.id, 'pending', new.delivery_address)
    on conflict (order_id) do nothing;

    perform public.assign_pending_deliveries();
  elsif new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    update public.deliveries
       set status = 'cancelled', cancelled_at = now()
     where order_id = new.id and status not in ('delivered', 'cancelled');
  end if;
  return null;
end;
$$;

revoke execute on function public.handle_order_status_change() from public, anon, authenticated;

drop trigger if exists on_order_status_change on public.orders;
create trigger on_order_status_change
  after insert or update of status on public.orders
  for each row execute function public.handle_order_status_change();


-- ── 5. Driver online / offline ──────────────────────────────────────────────
create or replace function public.set_driver_online(p_online boolean)
  returns boolean
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (
    select 1 from public.profiles
     where id = v_uid and role = 'driver' and coalesce(driver_status, 'approved') = 'approved'
  ) then
    raise exception 'Only approved drivers can go online' using errcode = '42501';
  end if;

  update public.profiles
     set is_online = coalesce(p_online, false), updated_at = now()
   where id = v_uid;

  if p_online then
    perform public.assign_pending_deliveries();
  end if;
  return coalesce(p_online, false);
end;
$$;


-- ── 6. Delivery actions: Picked up → Delivered ──────────────────────────────
create or replace function public.update_delivery_status(p_delivery_id uuid, p_status text)
  returns text
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_delivery public.deliveries%rowtype;
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  select * into v_delivery from public.deliveries where id = p_delivery_id for update;
  if not found or v_delivery.driver_id is distinct from v_uid then
    raise exception 'This delivery is not assigned to you' using errcode = '42501';
  end if;

  if p_status = 'picked_up' and v_delivery.status = 'assigned' then
    update public.deliveries set status = 'picked_up', picked_up_at = now() where id = p_delivery_id;
    update public.orders set status = 'out_for_delivery', updated_at = now()
     where id = v_delivery.order_id and status in ('paid', 'assigned');

  elsif p_status = 'delivered' and v_delivery.status in ('picked_up', 'in_transit') then
    update public.deliveries set status = 'delivered', delivered_at = now() where id = p_delivery_id;
    update public.orders set status = 'delivered', updated_at = now()
     where id = v_delivery.order_id and status in ('paid', 'assigned', 'out_for_delivery');
    -- The driver has room for another job now.
    perform public.assign_pending_deliveries();

  elsif v_delivery.status = p_status then
    null; -- double tap / retry: already done
  else
    raise exception 'This delivery cannot be marked % right now', replace(p_status, '_', ' ')
      using errcode = '22023';
  end if;

  return p_status;
end;
$$;


-- ── 7. Live GPS from the driver app ─────────────────────────────────────────
create or replace function public.update_driver_location(p_latitude double precision, p_longitude double precision)
  returns void
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid and role = 'driver') then
    raise exception 'Only drivers can share a location' using errcode = '42501';
  end if;
  if p_latitude is null or p_longitude is null
     or p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then
    raise exception 'Invalid coordinates' using errcode = '22023';
  end if;

  insert into public.driver_locations (driver_id, latitude, longitude, updated_at)
  values (v_uid, p_latitude, p_longitude, now())
  on conflict (driver_id) do update
     set latitude = excluded.latitude, longitude = excluded.longitude, updated_at = now();
end;
$$;


-- ── 8. Driver dashboard (deliveries + order + customer contact) ─────────────
-- Drivers can't read orders / profiles / order_items directly (RLS); this
-- returns just what is needed for THEIR deliveries.
create or replace function public.get_driver_dashboard()
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_profile public.profiles%rowtype;
begin
  select * into v_profile from public.profiles where id = v_uid;
  if not found or v_profile.role <> 'driver' then
    raise exception 'Only drivers can open the driver app' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'is_online', v_profile.is_online,
    'deliveries', coalesce((
      select jsonb_agg(row_data order by sort_key desc)
        from (
          select coalesce(d.delivered_at, d.cancelled_at, d.picked_up_at, d.assigned_at, d.created_at) as sort_key,
                 jsonb_build_object(
                   'id', d.id,
                   'order_id', d.order_id,
                   'status', d.status,
                   'assigned_at', d.assigned_at,
                   'picked_up_at', d.picked_up_at,
                   'delivered_at', d.delivered_at,
                   'cancelled_at', d.cancelled_at,
                   'created_at', d.created_at,
                   'pickup', jsonb_build_object(
                     'name', d.pickup_name, 'address', d.pickup_address,
                     'latitude', d.pickup_latitude, 'longitude', d.pickup_longitude),
                   'dropoff', jsonb_build_object(
                     'address', coalesce(d.dropoff_address, o.delivery_address),
                     'latitude', d.dropoff_latitude, 'longitude', d.dropoff_longitude),
                   'order', jsonb_build_object(
                     'total_amount', o.total_amount, 'status', o.status, 'created_at', o.created_at),
                   'customer', jsonb_build_object('name', c.full_name, 'phone', c.phone),
                   'items', coalesce((
                     select jsonb_agg(jsonb_build_object('name', i.product_name, 'quantity', i.quantity) order by i.product_name)
                       from public.order_items i where i.order_id = o.id), '[]'::jsonb)
                 ) as row_data
            from public.deliveries d
            join public.orders o on o.id = d.order_id
            left join public.profiles c on c.id = o.customer_id
           where d.driver_id = v_uid
           order by sort_key desc
           limit 100
        ) rows
    ), '[]'::jsonb)
  );
end;
$$;


-- ── 9. Permissions ──────────────────────────────────────────────────────────
revoke execute on function public.set_driver_online(boolean)                                from public, anon;
revoke execute on function public.update_delivery_status(uuid, text)                        from public, anon;
revoke execute on function public.update_driver_location(double precision, double precision) from public, anon;
revoke execute on function public.get_driver_dashboard()                                     from public, anon;
grant  execute on function public.set_driver_online(boolean)                                to authenticated;
grant  execute on function public.update_delivery_status(uuid, text)                        to authenticated;
grant  execute on function public.update_driver_location(double precision, double precision) to authenticated;
grant  execute on function public.get_driver_dashboard()                                     to authenticated;

-- delivery-route Edge Function (server only): read deliveries + driver
-- position, store geocoded drop-off coordinates.
grant select                                              on table public.deliveries       to service_role;
grant update (dropoff_latitude, dropoff_longitude)        on table public.deliveries       to service_role;
grant select                                              on table public.driver_locations to service_role;


-- ── 10. Paid orders from before this migration get a delivery too ───────────
insert into public.deliveries (order_id, status, dropoff_address)
select o.id, 'pending', o.delivery_address
  from public.orders o
 where o.status = 'paid'
   and not exists (select 1 from public.deliveries d where d.order_id = o.id);
