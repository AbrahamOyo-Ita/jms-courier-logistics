-- Placeholder sync (A5 rule 12): every "[PLACEHOLDER: …]" on the public site can be
-- given its real value from /admin/placeholders. The site reads the confirmed values
-- and shows them in place of the placeholder tag.

create table public.placeholder_values (
  token text primary key check (token ~ '^\[PLACEHOLDER' and length(token) <= 200),
  value text not null check (length(value) between 1 and 2000),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now()
);
alter table public.placeholder_values enable row level security;
revoke all on public.placeholder_values from anon, authenticated;
grant select on public.placeholder_values to anon, authenticated;
create policy "public reads confirmed values" on public.placeholder_values for select to anon, authenticated using (true);

-- Stats that count themselves. "delivered_shipments": the figure JMS enters is the
-- baseline (deliveries before the platform), plus every shipment delivered on it since.
alter table public.stats add column auto_source text check (auto_source in ('delivered_shipments'));

create or replace function public.delivered_shipment_count()
returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from public.shipments where status = 'delivered';
$$;
revoke all on function public.delivered_shipment_count() from public;
grant execute on function public.delivered_shipment_count() to anon, authenticated, service_role;
