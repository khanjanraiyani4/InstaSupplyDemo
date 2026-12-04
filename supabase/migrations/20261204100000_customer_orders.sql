-- ============================================================================
-- Customer app: product catalogue, placing orders, order history, tracking
--
--  * Signed-in users can read the tables the customer tabs need. RLS policies
--    (already in place) still limit rows to the customer's own data.
--  * Orders are created ONLY through `place_order()`, which reads prices from
--    `products` — the phone never decides prices or totals.
--  * Customers can see their assigned driver's location while a delivery is
--    active, and orders / deliveries / driver locations stream over Realtime.
-- ============================================================================


-- ── 1. Product details used by the catalogue ────────────────────────────────
alter table public.products add column if not exists category text;
alter table public.products add column if not exists unit text;


-- ── 2. Read access for signed-in users (rows still filtered by RLS) ─────────
-- The remote schema granted `authenticated` no SELECT on these tables.
grant select on table public.products         to authenticated;
grant select on table public.orders           to authenticated;
grant select on table public.order_items      to authenticated;
grant select on table public.payments         to authenticated;
grant select on table public.deliveries       to authenticated;
grant select on table public.driver_locations to authenticated;

-- Writes to orders / order_items happen only inside place_order() (security
-- definer). No direct INSERT / UPDATE / DELETE is granted to clients.


-- ── 3. Customers can see their driver's location during an active delivery ──
drop policy if exists "Customers can view assigned driver location" on public.driver_locations;
create policy "Customers can view assigned driver location" on public.driver_locations
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.deliveries d
      join public.orders o on o.id = d.order_id
      where d.driver_id = driver_locations.driver_id
        and o.customer_id = (select auth.uid())
        and d.status in ('assigned', 'picked_up', 'in_transit')
    )
  );


-- ── 4. Idempotency key so a double-tapped "Place order" creates one order ───
alter table public.orders add column if not exists client_request_id uuid;

create unique index if not exists orders_customer_client_request_key
  on public.orders (customer_id, client_request_id)
  where client_request_id is not null;


-- ── 5. place_order(): the only way to create an order ───────────────────────
-- p_items: [{ "product_id": "<uuid>", "quantity": 2 }, ...]
-- Returns the order id. Calling again with the same p_client_request_id
-- returns the same order instead of creating a second one.
create or replace function public.place_order(
  p_items             jsonb,
  p_delivery_address  text,
  p_client_request_id uuid default null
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
    insert into public.orders (customer_id, total_amount, status, delivery_address, client_request_id)
    values (v_uid, 0, 'pending', v_address, p_client_request_id)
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

  return v_order_id;
end;
$$;

revoke execute on function public.place_order(jsonb, text, uuid) from public, anon;
grant execute on function public.place_order(jsonb, text, uuid) to authenticated;


-- ── 6. Live updates over Supabase Realtime ──────────────────────────────────
-- Realtime applies RLS, so customers only receive their own rows.
do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['orders', 'deliveries', 'driver_locations'] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end;
$$;
