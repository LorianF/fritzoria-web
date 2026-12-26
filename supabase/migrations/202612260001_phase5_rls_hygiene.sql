-- Explicit deny policies for service-role-only sandbox tables so Supabase
-- Security Advisor does not flag rls_enabled_no_policy while keeping service_role intact.
begin;

alter table if exists public.sandbox_payment_events enable row level security;
drop policy if exists sandbox_payment_events_deny_client on public.sandbox_payment_events;
create policy sandbox_payment_events_deny_client
  on public.sandbox_payment_events
  for all
  to anon, authenticated
  using (false)
  with check (false);

alter table if exists public.sandbox_stock_holds enable row level security;
drop policy if exists sandbox_stock_holds_deny_client on public.sandbox_stock_holds;
create policy sandbox_stock_holds_deny_client
  on public.sandbox_stock_holds
  for all
  to anon, authenticated
  using (false)
  with check (false);

commit;
