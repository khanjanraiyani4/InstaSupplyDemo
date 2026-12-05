-- ============================================================================
-- Customer cancels an order → full Stripe refund
--
-- Rule: a customer can cancel a PAID order until the driver picks it up
-- (orders.status 'paid' or 'assigned'). After pickup the goods are on the
-- truck, so cancelling is refused. The whole order total is refunded.
--
-- Flow (cancel-order Edge Function, service role):
--   1. cancel_order_for_refund()  locks the delivery + order, checks the rule,
--      marks the order cancelled (the existing trigger cancels the delivery
--      and notifies the driver) and marks the payment refund_status='pending'.
--      All in one transaction, so it can't race the driver's "Picked up".
--   2. The function asks Stripe for the refund (idempotency key per order)
--      and records the result. If Stripe is unreachable the order stays
--      cancelled with refund 'pending'; calling cancel-order again, or the
--      stripe-webhook refund events, finish it. A refund is never sent twice.
--
-- Clients get no new write access: only service_role can run the function.
-- ============================================================================


-- ── 1. Columns ──────────────────────────────────────────────────────────────
alter table public.orders
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancelled_by text;

alter table public.orders drop constraint if exists orders_cancelled_by_check;
alter table public.orders
  add constraint orders_cancelled_by_check
  check (cancelled_by is null or cancelled_by in ('customer', 'system'));

alter table public.payments
  add column if not exists refund_status       text,
  add column if not exists stripe_refund_id    text,
  add column if not exists refund_requested_at timestamptz,
  add column if not exists refunded_at         timestamptz,
  add column if not exists refund_error        text;

alter table public.payments drop constraint if exists payments_refund_status_check;
alter table public.payments
  add constraint payments_refund_status_check
  check (refund_status is null or refund_status in ('pending', 'succeeded', 'failed'));

create unique index if not exists payments_stripe_refund_id_key
  on public.payments (stripe_refund_id)
  where stripe_refund_id is not null;


-- ── 2. cancel_order_for_refund(): the only way an order gets cancelled ──────
-- Returns jsonb:
--   { result: 'cancelled' | 'already_cancelled' | 'not_found' | 'too_late' | 'not_paid',
--     order_status, payment_intent_id, payment_status, refund_status, amount }
create or replace function public.cancel_order_for_refund(p_order_id uuid, p_customer_id uuid)
  returns jsonb
  language plpgsql
  security definer
  set search_path = ''
as $$
declare
  v_delivery public.deliveries%rowtype;
  v_order    public.orders%rowtype;
  v_payment  public.payments%rowtype;
  v_result   text;
begin
  if p_order_id is null or p_customer_id is null then
    return jsonb_build_object('result', 'not_found');
  end if;

  -- Lock the delivery BEFORE the order: update_delivery_status() and
  -- assign_pending_deliveries() lock in that same order, so no deadlock, and a
  -- simultaneous "Picked up" either finishes first (→ too_late) or waits.
  select * into v_delivery from public.deliveries where order_id = p_order_id for update;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found or v_order.customer_id is distinct from p_customer_id then
    return jsonb_build_object('result', 'not_found');
  end if;

  if v_order.status = 'cancelled' then
    v_result := 'already_cancelled';
  elsif v_order.status in ('out_for_delivery', 'delivered')
     or v_delivery.status in ('picked_up', 'in_transit', 'delivered') then
    return jsonb_build_object('result', 'too_late', 'order_status', v_order.status);
  elsif v_order.status not in ('paid', 'assigned') then
    -- pending / payment_failed: an unpaid checkout draft, not a placed order.
    return jsonb_build_object('result', 'not_paid', 'order_status', v_order.status);
  else
    update public.orders
       set status = 'cancelled', cancelled_at = now(), cancelled_by = 'customer', updated_at = now()
     where id = v_order.id;
    v_result := 'cancelled';
  end if;

  -- Money was taken → a refund is owed (set once; retries keep the state).
  update public.payments
     set refund_status = 'pending', refund_requested_at = now(), updated_at = now()
   where order_id = v_order.id
     and status = 'succeeded'
     and refund_status is null;

  select * into v_payment from public.payments where order_id = v_order.id;

  return jsonb_build_object(
    'result',            v_result,
    'order_status',      'cancelled',
    'payment_intent_id', v_payment.stripe_payment_intent_id,
    'payment_status',    v_payment.status,
    'refund_status',     v_payment.refund_status,
    'amount',            coalesce(v_payment.amount, v_order.total_amount)
  );
end;
$$;

revoke execute on function public.cancel_order_for_refund(uuid, uuid) from public, anon, authenticated;
grant  execute on function public.cancel_order_for_refund(uuid, uuid) to service_role;


-- ── 3. Customer notification when an order is cancelled ─────────────────────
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
  elsif new.status = 'cancelled' and tg_op = 'UPDATE' and old.status in ('paid', 'assigned') then
    perform public.queue_notification(
      new.customer_id, 'order_cancelled',
      'Order cancelled',
      'Order ' || public.short_order_ref(new.id) || ' was cancelled. Your refund is on its way.',
      jsonb_build_object('role', 'customer', 'order_id', new.id)
    );
  end if;
  return null;
end;
$$;

revoke execute on function public.notify_order_change() from public, anon, authenticated;
