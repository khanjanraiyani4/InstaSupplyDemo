-- ============================================================================
-- send-push Edge Function access (service role)
--
-- This project doesn't auto-grant new tables to the Data API roles, so the
-- service role used by send-push couldn't read the notification it was asked
-- to send ("Could not load the notification."). Grant exactly what it uses:
--   notifications  read the row, mark it sent / record the error
--   push_tokens    read the user's devices, delete tokens FCM rejects
-- App users still have no direct access (RLS + earlier revokes).
-- ============================================================================

grant select, update on table public.notifications to service_role;
grant select, delete on table public.push_tokens   to service_role;
