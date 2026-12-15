-- Scoped dashboard aggregation avoids truncating totals at a client page limit.
create or replace function public.admin_revenue_today(p_origin_cities text[] default null)
returns table(currency text,amount_minor bigint)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  return query select p.currency,coalesce(sum(p.amount_minor),0)::bigint
  from public.payments p join public.shipments s on s.id=p.shipment_id
  where p.status='verified' and p.verified_at >= date_trunc('day',now() at time zone 'utc') at time zone 'utc'
    and (p_origin_cities is null or s.origin_city_id=any(p_origin_cities))
  group by p.currency;
end $$;
revoke all on function public.admin_revenue_today(text[]) from public,anon,authenticated;
grant execute on function public.admin_revenue_today(text[]) to service_role;
