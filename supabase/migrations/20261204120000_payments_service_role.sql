-- ============================================================================
-- Stripe payments: server-side access for Edge Functions
--
-- `create-payment-intent` and `stripe-webhook` run with the service-role key
-- (server only — never shipped in the app). The remote schema granted
-- service_role no SELECT/INSERT/UPDATE on these tables, so it could not record
-- payments or mark orders as paid. Grant what the payment flow needs.
--
-- Clients are unaffected: `authenticated` still only has SELECT on orders and
-- payments (filtered by RLS) and cannot change payment or order status.
-- ============================================================================

grant select, insert, update on table public.payments to service_role;
grant select, update         on table public.orders   to service_role;
grant select                 on table public.order_items to service_role;
grant select                 on table public.profiles to service_role;

-- Payments for this marketplace are in Canadian dollars.
alter table public.payments alter column currency set default 'cad';
