-- ============================================================================
-- Customer location: exact delivery coordinates
--
--  * The app asks a customer for location access at signup / login and saves
--    the GPS position with their default delivery address (user_addresses,
--    which already had latitude / longitude columns).
--  * Checkout sends the delivery pin (GPS or moved by the customer on the
--    map). place_order() stores it on the order and as the saved address.
--  * When the order is paid, the delivery's drop-off gets those coordinates,
--    so the driver's map shows the exact spot — no geocoding of the address
--    text needed.
--
-- Security:
--  * Customers read only their own saved address (existing RLS policy).
--    Writes go through the functions below, which validate the values.
--  * Drivers never read user_addresses; they see the drop-off of deliveries
--    assigned to them (get_driver_dashboard), as before.
-- ============================================================================


-- ── 1. Coordinates on orders ────────────────────────────────────────────────
alter table public.orders
  add column if not exists delivery_latitude  double precision,
  add column if not exists delivery_longitude double precision;

alter table public.orders drop constraint if exists orders_delivery_coords_check;
alter table public.orders add constraint orders_delivery_coords_check check (
  (delivery_latitude is null and delivery_longitude is null)
  or (delivery_latitude  between -90  and 90
      and delivery_longitude between -180 and 180)
);


-- ── 2. Saved delivery address: read own, write via function ─────────────────
alter table public.user_addresses alter column country set default 'Canada';

alter table public.user_addresses drop constraint if exists user_addresses_coords_check;
alter table public.user_addresses add constraint user_addresses_coords_check check (
  (latitude is null and longitude is null)
  or (latitude  between -90  and 90
      and longitude between -180 and 180)
);

-- RLS ("Users can view own addresses") limits rows to the caller's own.
grant select on table public.user_addresses to authenticated;


-- Upserts the caller's default address with a position (and the address text
-- when given). Internal helper; the public entry points validate first.
create or replace function public.upsert_default_location(
  p_user_id   uuid,
  p_latitude  double precision,
  p_longitude double precision,
  p_address   text
)
  returns public.user_addresses
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_row public.user_addresses;
begin
  insert into public.user_addresses as a (
    user_id, address_label, recipient_name, phone,
    address_line, city, state, postal_code, country,
    latitude, longitude, is_default
  )
  select p_user_id, 'Jobsite',
         coalesce(nullif(trim(p.full_name), ''), 'Customer'),
         coalesce(p.phone, ''),
         coalesce(p_address, ''), '', '', '', 'Canada',
         p_latitude, p_longitude, true
    from public.profiles p
   where p.id = p_user_id
  on conflict (user_id) where is_default = true do update
     set latitude     = excluded.latitude,
         longitude    = excluded.longitude,
         address_line = coalesce(nullif(excluded.address_line, ''), a.address_line),
         updated_at   = now()
  returning * into v_row;

  return v_row;
end;
$$;

revoke execute on function public.upsert_default_location(uuid, double precision, double precision, text)
  from public, anon, authenticated;


-- ── 3. save_customer_location(): GPS captured at signup / login ─────────────
-- Returns the saved address { address, latitude, longitude, updated_at }.
create or replace function public.save_customer_location(
  p_latitude  double precision,
  p_longitude double precision,
  p_address   text default null
)
  returns jsonb
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_address text := nullif(trim(p_address), '');
  v_row     public.user_addresses;
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles where id = v_uid and role = 'customer') then
    raise exception 'Only customers have a delivery location' using errcode = '42501';
  end if;

  if p_latitude is null or p_longitude is null
     or p_latitude  not between -90  and 90
     or p_longitude not between -180 and 180 then
    raise exception 'Invalid location' using errcode = '22023';
  end if;

  if length(v_address) > 500 then
    raise exception 'Address is too long' using errcode = '22023';
  end if;

  v_row := public.upsert_default_location(v_uid, p_latitude, p_longitude, v_address);

  return jsonb_build_object(
    'address',    nullif(v_row.address_line, ''),
    'latitude',   v_row.latitude,
    'longitude',  v_row.longitude,
    'updated_at', v_row.updated_at
  );
end;
$$;

revoke execute on function public.save_customer_location(double precision, double precision, text)
  from public, anon;
grant execute on function public.save_customer_location(double precision, double precision, text)
  to authenticated;


-- ── 4. place_order() now takes the delivery pin ─────────────────────────────
-- The old 3-argument version is removed so calls can't skip the coordinates.
drop function if exists public.place_order(jsonb, text, uuid);

create or replace function public.place_order(
  p_items              jsonb,
  p_delivery_address   text,
  p_delivery_latitude  double precision,
  p_delivery_longitude double precision,
  p_client_request_id  uuid default null
)
  returns uuid
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_address  text := nullif(trim(p_delivery_address), '');
  v_order_id uuid;
  v_total    numeric(10,2);
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles where id = v_uid and role = 'customer') then
    raise exception 'Only customers can place orders' using errcode = '42501';
  end if;

  if v_address is null or length(v_address) > 500 then
    raise exception 'A delivery address is required' using errcode = '22023';
  end if;

  if p_delivery_latitude is null or p_delivery_longitude is null
     or p_delivery_latitude  not between -90  and 90
     or p_delivery_longitude not between -180 and 180 then
    raise exception 'Set the delivery location on the map' using errcode = '22023';
  end if;

  if p_items is null
     or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0
     or jsonb_array_length(p_items) > 50 then
    raise exception 'Your cart is empty' using errcode = '22023';
  end if;

  -- Same request again (double tap / retry after a lost response).
  if p_client_request_id is not null then
    select id into v_order_id
    from public.orders
    where customer_id = v_uid and client_request_id = p_client_request_id;
    if found then
      return v_order_id;
    end if;
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_items) e
    where jsonb_typeof(e -> 'quantity') <> 'number'
       or (e ->> 'quantity')::numeric <> trunc((e ->> 'quantity')::numeric)
       or (e ->> 'quantity')::int not between 1 and 999
       or (e ->> 'product_id') is null
  ) then
    raise exception 'Invalid cart item' using errcode = '22023';
  end if;

  if exists (
    select 1
    from (select distinct (e ->> 'product_id')::uuid as product_id
          from jsonb_array_elements(p_items) e) r
    where not exists (
      select 1 from public.products p
      where p.id = r.product_id and p.is_available
    )
  ) then
    raise exception 'Some items in your cart are no longer available' using errcode = '22023';
  end if;

  begin
    insert into public.orders (
      customer_id, total_amount, status, delivery_address,
      delivery_latitude, delivery_longitude, client_request_id
    )
    values (
      v_uid, 0, 'pending', v_address,
      p_delivery_latitude, p_delivery_longitude, p_client_request_id
    )
    returning id into v_order_id;
  exception when unique_violation then
    -- A concurrent call with the same request id won the race.
    select id into v_order_id
    from public.orders
    where customer_id = v_uid and client_request_id = p_client_request_id;
    return v_order_id;
  end;

  -- Prices come from the products table, never from the client.
  insert into public.order_items (order_id, product_id, product_name, quantity, unit_price, subtotal)
  select v_order_id, p.id, p.name, r.quantity, p.price, p.price * r.quantity
  from (
    select (e ->> 'product_id')::uuid as product_id,
           sum((e ->> 'quantity')::int) as quantity
    from jsonb_array_elements(p_items) e
    group by 1
  ) r
  join public.products p on p.id = r.product_id;

  select coalesce(sum(subtotal), 0) into v_total
  from public.order_items
  where order_id = v_order_id;

  update public.orders
     set total_amount = v_total,
         updated_at   = now()
   where id = v_order_id;

  -- Remember this address + pin for the next order.
  perform public.upsert_default_location(v_uid, p_delivery_latitude, p_delivery_longitude, v_address);

  return v_order_id;
end;
$$;

revoke execute on function public.place_order(jsonb, text, double precision, double precision, uuid)
  from public, anon;
grant execute on function public.place_order(jsonb, text, double precision, double precision, uuid)
  to authenticated;


-- ── 5. Paid order → delivery with the exact drop-off ────────────────────────
create or replace function public.handle_order_status_change()
  returns trigger
  language plpgsql
  security definer
  set search_path = ''
as $$
begin
  if new.status = 'paid' and (tg_op = 'INSERT' or old.status is distinct from 'paid') then
    insert into public.deliveries (order_id, status, dropoff_address, dropoff_latitude, dropoff_longitude)
    values (new.id, 'pending', new.delivery_address, new.delivery_latitude, new.delivery_longitude)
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


-- ── 6. Backfill: deliveries of orders that already have coordinates ─────────
update public.deliveries d
   set dropoff_latitude  = o.delivery_latitude,
       dropoff_longitude = o.delivery_longitude
  from public.orders o
 where o.id = d.order_id
   and o.delivery_latitude is not null
   and d.dropoff_latitude is null;
