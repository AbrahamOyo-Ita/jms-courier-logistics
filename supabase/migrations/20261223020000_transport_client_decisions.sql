-- =====================================================================================
-- JMS Logistics & Transport: the client's business decisions of 15 Dec 2026
-- (docs/TRANSPORT_DECISIONS.md). Builds on 20261223010000_transport_core.sql.
--
--  §2 Hybrid model: partner operators, accredited airlines and travel partners (no
--     charter), and JMS's own fleet, all through the same gate.
--  §3 Compliance by mode AND jurisdiction; routes have their own activation gate.
--  §4 Everything commercial is data managed in the dashboard: services per
--     jurisdiction, operator agreements (commission), policies, charges. Nothing is
--     seeded: without a configured agreement and policy, nothing can be sold.
--  §5 Configurable cancellation policies; refunds wait in a pending account until
--     finance approves them (or the policy allows automatic refunds).
--  §6 Luggage allowance shown before payment; a per-passenger luggage ceiling pushes
--     heavy goods to the separate cargo (logistics) booking.
--  §7 Automated settlement: per-booking breakdown, service charges as their own
--     ledger line, statements created on each operator's cycle.
--  §8 Air is scheduled flights through partners: no crew management, no seat map by
--     default, flight number required, partner integrations configured per operator.
-- =====================================================================================

-- Drops constraints by what they check (generated names differ between Postgres builds).
create or replace function private.drop_constraints_like(p_table regclass, p_type "char", p_pattern text)
returns void language plpgsql set search_path = '' as $$
declare c record;
begin
  for c in select conname from pg_catalog.pg_constraint
           where conrelid = p_table and contype = p_type and pg_catalog.pg_get_constraintdef(oid) like p_pattern loop
    execute format('alter table %s drop constraint %I', p_table, c.conname);
  end loop;
end $$;
revoke all on function private.drop_constraints_like(regclass, "char", text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------
-- §2 Operators: partner type and settlement cycle. Vehicles: cargo capacity (the
-- multipurpose vessel) and registrations unique per operator (aircraft types repeat).
-- ---------------------------------------------------------------------------------
alter table public.transport_operators
  add column partner_type text not null default 'operator'
    check (partner_type in ('operator','airline','travel_partner','jms_fleet')),
  add column settlement_cycle text not null default 'manual'
    check (settlement_cycle in ('manual','weekly','fortnightly','monthly'));

select private.drop_constraints_like('public.vehicles', 'u', 'UNIQUE (mode, registration)');
alter table public.vehicles
  add column cargo_capacity_kg int check (cargo_capacity_kg between 1 and 100000000),
  add constraint vehicles_operator_registration_key unique (operator_id, mode, registration);

alter table public.transport_drivers
  add column country_code text not null default 'NG' check (country_code ~ '^[A-Z]{2}$');

-- ---------------------------------------------------------------------------------
-- §1, §8 Services: booking behaviour per service (mode + jurisdiction).
-- ---------------------------------------------------------------------------------
alter table public.transport_services
  add column seat_selection boolean not null default true,
  add column crew_managed boolean not null default true,
  add column requires_passenger_id boolean not null default false,
  add column allowed_partner_types text[] not null default array['operator','jms_fleet']
    check (cardinality(allowed_partner_types) > 0
      and allowed_partner_types <@ array['operator','airline','travel_partner','jms_fleet']);

update public.transport_services set name = 'Scheduled flights, Nigeria', seat_selection = false,
  crew_managed = false, requires_passenger_id = true, allowed_partner_types = array['airline','travel_partner']
  where id = 'air_ng';

-- Crew and aircraft are the airline's responsibility under its Air Operator Certificate.
delete from public.transport_compliance_items where service_id = 'air_ng' and code in ('driver_vetting','inspection_regime');
update public.transport_compliance_items
  set label = 'Airline and travel partner accreditation confirmed',
      description = 'Each airline holds a valid Air Operator Certificate; each travel partner holds its NCAA/IATA accreditation. JMS sells scheduled flights only, no charter. [PLACEHOLDER: confirm the list]'
  where service_id = 'air_ng' and code = 'air_model_accreditation';
update public.transport_compliance_items
  set label = 'Operator agreements, commission and cancellation policy configured',
      description = 'Set per operator in the dashboard (agreements and policies). [PLACEHOLDER: confirm before go-live]'
  where code = 'fares_and_policy';

-- ---------------------------------------------------------------------------------
-- §3 Requirements by subject, mode, jurisdiction and partner type, managed in the
-- dashboard. Routes can carry their own permits.
-- ---------------------------------------------------------------------------------
select private.drop_constraints_like('public.transport_required_documents', 'p', '%');
select private.drop_constraints_like('public.transport_required_documents', 'c', '%subject_type%');
alter table public.transport_required_documents
  add column id uuid not null default gen_random_uuid() primary key,
  add column country_code text not null default 'NG' check (country_code ~ '^[A-Z]{2}$'),
  add column applies_to text[] check (applies_to <@ array['operator','airline','travel_partner','jms_fleet']),
  add column is_active boolean not null default true,
  add constraint transport_required_documents_subject_type_check
    check (subject_type in ('operator','vehicle','driver','route'));
create unique index transport_required_documents_key
  on public.transport_required_documents(subject_type, mode, country_code, kind);

select private.drop_constraints_like('public.transport_documents', 'c', '%subject_type%');
alter table public.transport_documents add constraint transport_documents_subject_type_check
  check (subject_type in ('operator','vehicle','driver','route'));

-- Air is partner-operated: no JMS-side crew or airframe papers.
delete from public.transport_required_documents where mode = 'air' and subject_type in ('vehicle','driver');
update public.transport_required_documents set label = 'Air Operator Certificate (airline) or NCAA/IATA accreditation (travel partner)'
  where subject_type = 'operator' and mode = 'air' and kind = 'operating_licence';
-- A signed partnership agreement is what makes a partner "confirmed" (final instruction).
insert into public.transport_required_documents(subject_type, mode, country_code, kind, label, expires, applies_to)
select 'operator', m, 'NG', 'operator_agreement', 'Signed JMS partnership agreement', true,
  array['operator','airline','travel_partner']
from unnest(array['road','sea','air']) m
on conflict do nothing;

drop function if exists private.documents_complete(text, uuid, text);
create or replace function private.documents_complete(
  p_subject_type text, p_subject uuid, p_mode text, p_country text, p_partner_type text default null
) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.transport_required_documents r
    where r.subject_type = p_subject_type and r.mode = p_mode and r.country_code = p_country and r.is_active
      and (r.applies_to is null or p_partner_type = any (r.applies_to))
      and not exists (
        select 1 from public.transport_documents d
        where d.subject_type = p_subject_type and d.subject_id = p_subject and d.kind = r.kind
          and d.status = 'accepted' and (not r.expires or (d.expires_on is not null and d.expires_on >= current_date))
      )
  );
$$;
revoke all on function private.documents_complete(text, uuid, text, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------
-- §5 Cancellation policies (no seeded policy: JMS configures each one).
-- ---------------------------------------------------------------------------------
create or replace function private.valid_policy_tiers(p jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(p) = 'array' and jsonb_array_length(p) between 0 and 8
    and not exists (
      select 1 from jsonb_array_elements(p) e
      where jsonb_typeof(e->'min_hours') <> 'number' or jsonb_typeof(e->'fee_bps') <> 'number'
        or (e->>'min_hours')::numeric < 0 or (e->>'min_hours')::numeric > 720
        or (e->>'fee_bps')::numeric not between 0 and 10000
    );
$$;

create table public.transport_cancellation_policies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 3 and 120),
  mode text check (mode in ('road','sea','air')),          -- null: any mode
  country_code text not null default 'NG' check (country_code ~ '^[A-Z]{2}$'),
  -- [{ "min_hours": 24, "fee_bps": 1000 }]: fee of the tier with the largest min_hours
  -- not above the hours left; no tier applies → no refund.
  tiers jsonb not null check (private.valid_policy_tiers(tiers)),
  -- 'manual': refunds wait for finance approval and reconciliation; 'auto': where permitted.
  refund_approval text not null default 'manual' check (refund_approval in ('manual','auto')),
  regulation_note text check (length(regulation_note) <= 2000),
  is_default boolean not null default false,
  is_active boolean not null default true,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
create unique index transport_cancellation_policies_default
  on public.transport_cancellation_policies(coalesce(mode, 'any'), country_code) where is_default and is_active;
create trigger transport_cancellation_policies_updated_at before update on public.transport_cancellation_policies
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------------
-- §7 Operator agreements: commission negotiated per operator and mode.
-- ---------------------------------------------------------------------------------
create table public.operator_agreements (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.organizations(id) on delete cascade,
  mode text not null check (mode in ('road','sea','air')),
  commission_bps int not null check (commission_bps between 0 and 10000),
  cancellation_policy_id uuid references public.transport_cancellation_policies(id),
  status text not null default 'draft' check (status in ('draft','active','ended')),
  effective_from date not null default current_date,
  ends_on date,
  notes text check (length(notes) <= 2000),
  confirmed_by uuid references auth.users(id),
  confirmed_at timestamptz,
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= effective_from)
);
create unique index operator_agreements_one_active on public.operator_agreements(operator_id, mode) where status = 'active';
create trigger operator_agreements_updated_at before update on public.operator_agreements
  for each row execute function private.set_updated_at();

create or replace function private.active_agreement(p_operator uuid, p_mode text)
returns public.operator_agreements language sql stable security definer set search_path = '' as $$
  select a.* from public.operator_agreements a
  where a.operator_id = p_operator and a.mode = p_mode and a.status = 'active'
    and a.effective_from <= current_date and (a.ends_on is null or a.ends_on >= current_date)
  limit 1;
$$;
revoke all on function private.active_agreement(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------
-- §7 Service charges (customer-facing, JMS revenue, own ledger line). None seeded.
-- ---------------------------------------------------------------------------------
create table public.transport_service_charges (
  id uuid primary key default gen_random_uuid(),
  label text not null check (length(label) between 3 and 80),
  mode text check (mode in ('road','sea','air')),
  country_code text not null default 'NG' check (country_code ~ '^[A-Z]{2}$'),
  operator_id uuid references public.organizations(id) on delete cascade,
  currency text not null check (currency in ('NGN','GHS')),
  flat_minor bigint not null default 0 check (flat_minor >= 0),
  percent_bps int not null default 0 check (percent_bps between 0 and 10000),
  per text not null default 'booking' check (per in ('booking','passenger')),
  refundable boolean not null default false,
  is_active boolean not null default true,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  check (flat_minor > 0 or percent_bps > 0)
);
create trigger transport_service_charges_updated_at before update on public.transport_service_charges
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------------
-- §8 Partner integrations (status feeds, schedule import, partner booking APIs).
-- Secrets never live here: secret_env names the environment variable that holds them.
-- ---------------------------------------------------------------------------------
create table public.transport_integrations (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.organizations(id) on delete cascade,
  mode text not null check (mode in ('road','sea','air')),
  purpose text not null check (purpose in ('status','schedule','booking')),
  provider text not null check (provider ~ '^[a-z0-9_]{2,40}$'),
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object'),
  secret_env text check (secret_env ~ '^[A-Z][A-Z0-9_]{2,60}$'),
  status text not null default 'inactive' check (status in ('inactive','testing','active')),
  last_sync_at timestamptz,
  last_error text check (length(last_error) <= 1000),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  unique (operator_id, mode, purpose)
);
create trigger transport_integrations_updated_at before update on public.transport_integrations
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------------
-- §6 Fare rules: commission and policy become optional overrides; luggage ceiling.
-- ---------------------------------------------------------------------------------
alter table public.fare_rules
  alter column commission_bps drop not null,
  drop column cancellation_policy,
  add column cancellation_policy_id uuid references public.transport_cancellation_policies(id),
  add column max_luggage_kg_per_passenger int check (max_luggage_kg_per_passenger between 1 and 500),
  add constraint fare_rules_luggage_ceiling check (max_luggage_kg_per_passenger is null or max_luggage_kg_per_passenger >= free_luggage_kg);

-- ---------------------------------------------------------------------------------
-- Routes: closed by default; open only on an active service with route permits.
-- ---------------------------------------------------------------------------------
alter table public.transport_routes alter column is_active set default false;
alter table public.transport_routes add column activated_by uuid references auth.users(id), add column activated_at timestamptz;

create or replace function public.route_eligible(p_route uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.transport_routes r join public.transport_services s on s.id = r.service_id
    where r.id = p_route and s.status = 'active'
      and private.documents_complete('route', r.id, s.mode, s.country_code)
  );
$$;
revoke all on function public.route_eligible(uuid) from public, anon, authenticated;
grant execute on function public.route_eligible(uuid) to service_role;

create or replace function private.route_gate() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s public.transport_services;
begin
  if new.is_active and (tg_op = 'INSERT' or not old.is_active) then
    select * into s from public.transport_services where id = new.service_id;
    if s.status <> 'active' then
      raise exception 'The % service must be live before this route can open', s.name using errcode='22023'; end if;
    if not private.documents_complete('route', new.id, s.mode, s.country_code) then
      raise exception 'Upload and verify the route permits before opening this route' using errcode='22023'; end if;
    new.activated_at := now();
  end if;
  return new;
end $$;
create trigger transport_routes_gate before insert or update of is_active on public.transport_routes
  for each row execute function private.route_gate();

-- ---------------------------------------------------------------------------------
-- Eligibility: jurisdiction-aware documents; an operator also needs an active agreement
-- for the mode (a confirmed partnership) and a partner type the service allows.
-- ---------------------------------------------------------------------------------
create or replace function public.operator_eligible(p_operator uuid, p_mode text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organizations o join public.transport_operators t on t.organization_id = o.id
    where o.id = p_operator and o.kind = 'transport_operator' and o.status = 'approved' and p_mode = any (t.modes)
      and private.documents_complete('operator', o.id, p_mode, o.country_code, t.partner_type)
      and (private.active_agreement(o.id, p_mode)).id is not null
  );
$$;

create or replace function public.vehicle_eligible(p_vehicle uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.vehicles v join public.organizations o on o.id = v.operator_id
    where v.id = p_vehicle and v.status = 'approved'
      and public.operator_eligible(v.operator_id, v.mode)
      and private.documents_complete('vehicle', v.id, v.mode, o.country_code)
  );
$$;

create or replace function public.driver_eligible(p_driver uuid, p_mode text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.transport_drivers d where d.id = p_driver and d.status = 'approved'
      and p_mode = any (d.modes) and d.licence_expires_on >= current_date
      and (d.operator_id is null or public.operator_eligible(d.operator_id, p_mode))
      and private.documents_complete('driver', d.id, p_mode,
        coalesce((select o.country_code from public.organizations o where o.id = d.operator_id), d.country_code)));
$$;
revoke all on function public.operator_eligible(uuid, text), public.vehicle_eligible(uuid), public.driver_eligible(uuid, text)
  from public, anon, authenticated;
grant execute on function public.operator_eligible(uuid, text), public.vehicle_eligible(uuid), public.driver_eligible(uuid, text)
  to service_role;

-- ---------------------------------------------------------------------------------
-- §8 Trips: crew optional where the service doesn't manage crew (partner flights).
-- ---------------------------------------------------------------------------------
alter table public.trips alter column driver_id drop not null;

drop function if exists public.create_trip(uuid,uuid,uuid,timestamptz,uuid,text);
create or replace function public.create_trip(
  p_route uuid, p_vehicle uuid, p_driver uuid, p_departure timestamptz, p_actor uuid, p_external_ref text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare r public.transport_routes; s public.transport_services; v public.vehicles; d public.transport_drivers;
  l public.seat_layouts; v_id uuid; v_arrival timestamptz; v_type text; v_ref text;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into r from public.transport_routes where id = p_route;
  if not found or not r.is_active then raise exception 'Route is not active' using errcode='22023'; end if;
  select * into s from public.transport_services where id = r.service_id;
  if s.status <> 'active' then raise exception 'The % service is not active yet', s.mode using errcode='22023'; end if;
  if not public.route_eligible(p_route) then
    raise exception 'A route permit is missing or expired' using errcode='22023'; end if;
  select * into v from public.vehicles where id = p_vehicle;
  if not found or v.mode <> s.mode then raise exception 'Vehicle does not run this mode' using errcode='22023'; end if;
  if not (private.user_manages_mode(p_actor, s.mode) or private.user_in_operator(p_actor, v.operator_id)) then
    raise exception 'Not allowed' using errcode='42501'; end if;
  select partner_type into v_type from public.transport_operators where organization_id = v.operator_id;
  if not (v_type = any (s.allowed_partner_types)) then
    raise exception 'This service does not accept % partners', replace(v_type, '_', ' ') using errcode='22023'; end if;
  if not public.vehicle_eligible(p_vehicle) then
    raise exception 'Vehicle or its operator is not approved, has no active agreement, or a document is missing or expired'
      using errcode='22023'; end if;
  v_ref := nullif(upper(trim(coalesce(p_external_ref, ''))), '');
  if s.mode = 'air' and v_ref is null then raise exception 'Enter the flight number' using errcode='22023'; end if;
  if p_driver is null then
    if s.crew_managed then raise exception 'Choose a driver' using errcode='22023'; end if;
  else
    select * into d from public.transport_drivers where id = p_driver;
    if not found or not public.driver_eligible(p_driver, s.mode) then
      raise exception 'Driver is not approved, or a licence or document is missing or expired' using errcode='22023'; end if;
    if d.operator_id is not null and d.operator_id <> v.operator_id then
      raise exception 'Driver works for another operator' using errcode='22023'; end if;
  end if;
  if p_departure <= now() then raise exception 'Departure must be in the future' using errcode='22023'; end if;
  v_arrival := p_departure + make_interval(mins => r.duration_minutes);
  if exists (select 1 from public.trips t where t.status not in ('completed','cancelled')
             and ((p_driver is not null and t.driver_id = p_driver) or (s.crew_managed and t.vehicle_id = p_vehicle))
             and tstzrange(t.departure_at, t.arrival_at + interval '30 minutes') && tstzrange(p_departure, v_arrival + interval '30 minutes')) then
    raise exception 'Driver or vehicle already has a trip at that time' using errcode='22023'; end if;
  select * into l from public.seat_layouts where id = v.seat_layout_id;
  insert into public.trips(route_id, operator_id, vehicle_id, driver_id, mode, departure_at, arrival_at, seats_total, created_by, external_ref)
    values (p_route, v.operator_id, p_vehicle, p_driver, s.mode, p_departure, v_arrival, jsonb_array_length(l.seats), p_actor, v_ref)
    returning id into v_id;
  insert into public.trip_seats(trip_id, label, seat_class, row_no, col_no)
    select v_id, e->>'label', coalesce(e->>'class', 'standard'), (e->>'row')::int, (e->>'col')::int
    from jsonb_array_elements(l.seats) e;
  insert into public.trip_events(trip_id, status, source, actor_id) values (v_id, 'scheduled', 'operator', p_actor);
  return v_id;
end $$;
revoke all on function public.create_trip(uuid,uuid,uuid,timestamptz,uuid,text) from public, anon, authenticated;
grant execute on function public.create_trip(uuid,uuid,uuid,timestamptz,uuid,text) to service_role;

-- Seats assigned by JMS where the service has no seat map (airlines assign at check-in).
create or replace function public.hold_any_seats(p_trip uuid, p_user uuid, p_count int)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_seats text[];
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  if p_count not between 1 and 10 then raise exception 'Book between 1 and 10 seats' using errcode='22023'; end if;
  -- Release this user's earlier hold first so its seats can be reused.
  update public.trip_seats set state = 'available', hold_id = null, hold_expires_at = null
    where trip_id = p_trip and state = 'held'
      and hold_id in (select id from public.seat_holds where trip_id = p_trip and user_id = p_user and status = 'active');
  update public.seat_holds set status = 'released' where trip_id = p_trip and user_id = p_user and status = 'active';
  select array_agg(label) into v_seats from (
    select label from public.trip_seats
    where trip_id = p_trip and (state = 'available' or (state = 'held' and hold_expires_at < now()))
    order by row_no, col_no limit p_count for update skip locked) x;
  if coalesce(cardinality(v_seats), 0) < p_count then raise exception 'seat_unavailable' using errcode='P0001'; end if;
  return public.hold_seats(p_trip, p_user, v_seats);
end $$;
revoke all on function public.hold_any_seats(uuid,uuid,int) from public, anon, authenticated;
grant execute on function public.hold_any_seats(uuid,uuid,int) to service_role;

-- ---------------------------------------------------------------------------------
-- Booking terms for a trip, resolved from configuration (never from code):
-- fare rule → commission (fare override, else agreement) → policy (fare override,
-- else agreement, else the jurisdiction's default for the mode, else any mode).
-- ---------------------------------------------------------------------------------
create or replace function public.trip_booking_terms(p_trip uuid, p_seat_class text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t public.trips; r public.transport_routes; s public.transport_services; f public.fare_rules;
  a public.operator_agreements; pol public.transport_cancellation_policies; v_reason text; v_charges jsonb;
begin
  select * into t from public.trips where id = p_trip;
  if not found then return jsonb_build_object('bookable', false, 'reason', 'trip_not_found'); end if;
  select * into r from public.transport_routes where id = t.route_id;
  select * into s from public.transport_services where id = r.service_id;
  -- Default class: the trip's first seat (layouts name their class: standard, economy...).
  select * into f from public.fare_rules where route_id = t.route_id and operator_id = t.operator_id and is_active
    and seat_class = coalesce(p_seat_class,
      (select ts.seat_class from public.trip_seats ts where ts.trip_id = t.id order by ts.row_no, ts.col_no limit 1));
  a := private.active_agreement(t.operator_id, t.mode);
  select * into pol from public.transport_cancellation_policies p where p.is_active and p.id = coalesce(
    f.cancellation_policy_id, a.cancellation_policy_id,
    (select x.id from public.transport_cancellation_policies x where x.is_active and x.is_default and x.mode = t.mode and x.country_code = s.country_code),
    (select x.id from public.transport_cancellation_policies x where x.is_active and x.is_default and x.mode is null and x.country_code = s.country_code));
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'label', c.label, 'flat_minor', c.flat_minor,
      'percent_bps', c.percent_bps, 'per', c.per, 'refundable', c.refundable) order by c.label), '[]'::jsonb)
    into v_charges
  from public.transport_service_charges c
  where c.is_active and c.country_code = s.country_code and (c.mode is null or c.mode = t.mode)
    and (c.operator_id is null or c.operator_id = t.operator_id) and c.currency = f.currency;
  v_reason := case
    when s.status <> 'active' then 'service_inactive'
    when not r.is_active or not public.route_eligible(r.id) then 'route_closed'
    when t.status not in ('scheduled','boarding') or t.departure_at <= now() then 'closed'
    when f.id is null then 'no_fare'
    when f.is_placeholder then 'fare_unconfirmed'
    when a.id is null then 'no_agreement'
    when pol.id is null then 'no_policy'
    when not public.vehicle_eligible(t.vehicle_id) then 'not_compliant'
    when t.driver_id is not null and not public.driver_eligible(t.driver_id, t.mode) then 'not_compliant'
    else null end;
  return jsonb_build_object(
    'bookable', v_reason is null, 'reason', v_reason,
    'seat_selection', s.seat_selection, 'requires_passenger_id', s.requires_passenger_id,
    'fare_rule_id', f.id, 'currency', f.currency, 'adult_fare_minor', f.adult_fare_minor,
    'child_fare_bps', f.child_fare_bps, 'infant_fare_minor', f.infant_fare_minor,
    'free_luggage_kg', f.free_luggage_kg, 'excess_luggage_per_kg_minor', f.excess_luggage_per_kg_minor,
    'max_luggage_kg_per_passenger', f.max_luggage_kg_per_passenger,
    'commission_bps', coalesce(f.commission_bps, a.commission_bps),
    'cancellation_policy_id', pol.id, 'cancellation_policy', coalesce(pol.tiers, '[]'::jsonb),
    'refund_approval', pol.refund_approval, 'policy_note', pol.regulation_note,
    'service_charges', v_charges);
end $$;
revoke all on function public.trip_booking_terms(uuid, text) from public, anon, authenticated;
grant execute on function public.trip_booking_terms(uuid, text) to service_role;

-- ---------------------------------------------------------------------------------
-- Bookings: service charge, refund handling snapshot.
-- ---------------------------------------------------------------------------------
select private.drop_constraints_like('public.transport_bookings', 'c', '%total_minor%');
alter table public.transport_bookings
  add column service_charge_minor bigint not null default 0 check (service_charge_minor >= 0),
  add column service_charge_refundable_minor bigint not null default 0 check (service_charge_refundable_minor >= 0),
  add column service_charge_refunded_minor bigint not null default 0 check (service_charge_refunded_minor >= 0),
  add column refund_approval text not null default 'manual' check (refund_approval in ('manual','auto')),
  add column cancellation_policy_id uuid references public.transport_cancellation_policies(id),
  add constraint transport_bookings_total_check
    check (total_minor > 0 and total_minor = fare_minor + luggage_fee_minor + service_charge_minor),
  -- refunded_minor and fees_minor cover the fare and luggage only.
  add constraint transport_bookings_refund_check check (refunded_minor + fees_minor <= fare_minor + luggage_fee_minor
    and service_charge_refunded_minor <= service_charge_minor
    and service_charge_refundable_minor <= service_charge_minor);

insert into public.ledger_accounts(code, currency) values
  ('transport_service_charges_ngn','NGN'), ('transport_service_charges_ghs','GHS'),
  ('transport_refunds_pending_ngn','NGN'), ('transport_refunds_pending_ghs','GHS'),
  ('transport_refunds_retained_ngn','NGN'), ('transport_refunds_retained_ghs','GHS')
on conflict do nothing;

drop function if exists public.price_seat_hold(uuid,jsonb,int);
create or replace function public.price_seat_hold(p_hold uuid, p_passengers jsonb, p_luggage_grams int)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare h public.seat_holds; v_class text; terms jsonb; p jsonb; v_fare bigint := 0; v_payers int := 0; v_pax int := 0;
  v_excess int; v_lug bigint := 0; v_sc bigint := 0; v_sc_ref bigint := 0; c jsonb; v_amt bigint; v_max int;
begin
  select * into h from public.seat_holds where id = p_hold;
  if not found then raise exception 'Hold not found' using errcode='22023'; end if;
  select seat_class into v_class from public.trip_seats where trip_id = h.trip_id and label = h.seats[1];
  terms := public.trip_booking_terms(h.trip_id, v_class);
  if terms->>'fare_rule_id' is null then raise exception 'No fare is set for this trip' using errcode='22023'; end if;
  for p in select value from jsonb_array_elements(coalesce(p_passengers, '[]'::jsonb)) loop
    v_pax := v_pax + 1;
    v_fare := v_fare + case p->>'type'
      when 'child' then round((terms->>'adult_fare_minor')::bigint * (terms->>'child_fare_bps')::int / 10000.0)::bigint
      when 'infant' then (terms->>'infant_fare_minor')::bigint
      else (terms->>'adult_fare_minor')::bigint end;
    if coalesce(p->>'type', 'adult') <> 'infant' then v_payers := v_payers + 1; end if;
  end loop;
  v_excess := greatest(0, coalesce(p_luggage_grams, 0) - (terms->>'free_luggage_kg')::int * 1000 * v_payers);
  v_lug := ceil(v_excess / 1000.0)::bigint * (terms->>'excess_luggage_per_kg_minor')::bigint;
  for c in select value from jsonb_array_elements(terms->'service_charges') loop
    v_amt := (c->>'flat_minor')::bigint * case when c->>'per' = 'passenger' then v_pax else 1 end
      + round(v_fare * (c->>'percent_bps')::int / 10000.0)::bigint;
    v_sc := v_sc + v_amt;
    if (c->>'refundable')::boolean then v_sc_ref := v_sc_ref + v_amt; end if;
  end loop;
  v_max := (terms->>'max_luggage_kg_per_passenger')::int;
  return terms || jsonb_build_object('fare_minor', v_fare, 'luggage_fee_minor', v_lug, 'service_charge_minor', v_sc,
    'service_charge_refundable_minor', v_sc_ref, 'total_minor', v_fare + v_lug + v_sc,
    'free_luggage_total_kg', (terms->>'free_luggage_kg')::int * v_payers,
    'luggage_over_limit', v_max is not null and coalesce(p_luggage_grams, 0) > v_max * 1000 * greatest(v_payers, 1),
    'is_placeholder', not (terms->>'bookable')::boolean);
end $$;
revoke all on function public.price_seat_hold(uuid,jsonb,int) from public, anon, authenticated;
grant execute on function public.price_seat_hold(uuid,jsonb,int) to service_role;

-- Pay from the wallet and issue tickets, in one transaction. Idempotent on the key.
-- Status: confirmed | already_confirmed | insufficient_funds | hold_expired |
-- not_bookable (with reason) | luggage_over_limit | passenger_id_required.
drop function if exists public.confirm_transport_booking(uuid,uuid,jsonb,int,int,text);
create or replace function public.confirm_transport_booking(
  p_hold uuid, p_user uuid, p_passengers jsonb, p_luggage_grams int, p_luggage_pieces int, p_idempotency_key text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare h public.seat_holds; t public.trips; r public.transport_routes; b public.transport_bookings; price jsonb;
  v_account uuid; v_balance bigint; v_id uuid; v_ref text; v_country text; p jsonb; i int := 0; v_fare bigint;
  v_fare_lug bigint;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into b from public.transport_bookings where idempotency_key = p_idempotency_key;
  if found then
    if b.user_id <> p_user then raise exception 'Idempotency key reused' using errcode='22023'; end if;
    return jsonb_build_object('status', 'already_confirmed', 'booking_id', b.id);
  end if;
  select * into h from public.seat_holds where id = p_hold and user_id = p_user for update;
  if not found then raise exception 'Hold not found' using errcode='22023'; end if;
  select * into b from public.transport_bookings where hold_id = p_hold;
  if found then return jsonb_build_object('status', 'already_confirmed', 'booking_id', b.id); end if;
  if h.status <> 'active' or h.expires_at < now() then return jsonb_build_object('status', 'hold_expired'); end if;
  if jsonb_typeof(p_passengers) <> 'array' or jsonb_array_length(p_passengers) <> cardinality(h.seats) then
    raise exception 'Give details for every seat' using errcode='22023'; end if;
  select * into t from public.trips where id = h.trip_id for update;
  select * into r from public.transport_routes where id = t.route_id;
  -- The gate is re-checked at the moment of sale (trip_booking_terms covers service,
  -- route, fare confirmation, agreement, policy and every party's documents).
  price := public.price_seat_hold(p_hold, p_passengers, p_luggage_grams);
  if not (price->>'bookable')::boolean then
    return jsonb_build_object('status', 'not_bookable', 'reason', price->>'reason'); end if;
  if (price->>'luggage_over_limit')::boolean then
    return jsonb_build_object('status', 'luggage_over_limit', 'max_kg_per_passenger', (price->>'max_luggage_kg_per_passenger')::int);
  end if;
  if (price->>'requires_passenger_id')::boolean and exists (
      select 1 from jsonb_array_elements(p_passengers) x
      where coalesce(x->>'type','adult') <> 'infant' and (coalesce(x->>'idType','') = '' or coalesce(x->>'idLast4','') = '')) then
    return jsonb_build_object('status', 'passenger_id_required');
  end if;
  v_account := private.wallet_ledger_account(p_user, null, price->>'currency', 'balance');
  perform 1 from public.ledger_accounts where id = v_account for update;
  select coalesce(sum(amount_minor), 0) into v_balance from public.ledger_entries where account_id = v_account;
  if v_balance < (price->>'total_minor')::bigint then
    return jsonb_build_object('status', 'insufficient_funds', 'shortfall_minor', (price->>'total_minor')::bigint - v_balance,
      'currency', price->>'currency');
  end if;
  select c.country_code into v_country from public.terminals tm join public.cities c on c.id = tm.city_id
    where tm.id = r.origin_terminal_id;
  v_ref := 'JMT-' || case t.mode when 'road' then 'RD' when 'sea' then 'SE' else 'AR' end || '-' || coalesce(v_country, 'XX')
    || '-' || lpad(nextval('public.transport_booking_seq')::text, 6, '0');
  insert into public.transport_bookings(reference, user_id, trip_id, hold_id, idempotency_key, currency, fare_minor,
      luggage_grams, luggage_pieces, luggage_fee_minor, service_charge_minor, service_charge_refundable_minor, total_minor,
      commission_bps, cancellation_policy, cancellation_policy_id, refund_approval, fare_rule_id)
    values (v_ref, p_user, t.id, p_hold, p_idempotency_key, price->>'currency', (price->>'fare_minor')::bigint,
      coalesce(p_luggage_grams, 0), coalesce(p_luggage_pieces, 0), (price->>'luggage_fee_minor')::bigint,
      (price->>'service_charge_minor')::bigint, (price->>'service_charge_refundable_minor')::bigint,
      (price->>'total_minor')::bigint, (price->>'commission_bps')::int, price->'cancellation_policy',
      (price->>'cancellation_policy_id')::uuid, price->>'refund_approval', (price->>'fare_rule_id')::uuid)
    returning id into v_id;
  for p in select value from jsonb_array_elements(p_passengers) loop
    i := i + 1;
    if not (p->>'seat' = any (h.seats)) then raise exception 'Seat % is not in this hold', p->>'seat' using errcode='22023'; end if;
    v_fare := case p->>'type'
      when 'child' then round((price->>'adult_fare_minor')::bigint * (price->>'child_fare_bps')::int / 10000.0)::bigint
      when 'infant' then (price->>'infant_fare_minor')::bigint else (price->>'adult_fare_minor')::bigint end;
    insert into public.tickets(reference, booking_id, trip_id, seat_label, passenger_type, passenger_name, passenger_phone,
        id_type, id_last4, emergency_contact_name, emergency_contact_phone, fare_minor)
      values (v_ref || '-' || i, v_id, t.id, p->>'seat', coalesce(p->>'type', 'adult'), trim(p->>'name'),
        nullif(p->>'phone', ''), nullif(p->>'idType', ''), nullif(p->>'idLast4', ''),
        trim(p->>'emergencyName'), p->>'emergencyPhone', v_fare);
  end loop;
  update public.trip_seats set state = 'sold', hold_id = null, hold_expires_at = null
    where trip_id = t.id and label = any (h.seats) and hold_id = p_hold;
  update public.seat_holds set status = 'converted' where id = p_hold;
  -- Fare and luggage are held until the trip completes; the service charge is JMS
  -- revenue straight away (reversed through the refund queue if it is refunded).
  v_fare_lug := (price->>'fare_minor')::bigint + (price->>'luggage_fee_minor')::bigint;
  perform private.post_journal('transport:book:' || v_id, 'transport_fare', v_account,
    public.system_ledger_account('transport_fares_held', price->>'currency'), v_fare_lug);
  if (price->>'service_charge_minor')::bigint > 0 then
    perform private.post_journal('transport:charge:' || v_id, 'transport_service_charge', v_account,
      public.system_ledger_account('transport_service_charges', price->>'currency'), (price->>'service_charge_minor')::bigint);
  end if;
  perform private.transport_notify(p_user, 'booking:' || v_id || ':confirmed', 'booking_confirmed', 'Booking confirmed',
    'Your tickets for ' || t.reference || ' (' || v_ref || ') are ready. Show the QR code when boarding.',
    '/app/trips/' || v_id);
  return jsonb_build_object('status', 'confirmed', 'booking_id', v_id);
end $$;
revoke all on function public.confirm_transport_booking(uuid,uuid,jsonb,int,int,text) from public, anon, authenticated;
grant execute on function public.confirm_transport_booking(uuid,uuid,jsonb,int,int,text) to service_role;

-- ---------------------------------------------------------------------------------
-- §5 Refund queue. A refund leaves the held fares (or service charges) for a pending
-- account; approval credits the wallet, rejection moves it to "retained" for finance
-- to reconcile with the operator. Every step is its own journal.
-- ---------------------------------------------------------------------------------
create sequence public.transport_refund_seq;
create table public.transport_refunds (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('TRF-' || lpad(nextval('public.transport_refund_seq')::text, 6, '0')),
  booking_id uuid not null references public.transport_bookings(id),
  ticket_id uuid references public.tickets(id),
  user_id uuid not null references auth.users(id),
  currency text not null check (currency in ('NGN','GHS')),
  amount_minor bigint not null check (amount_minor > 0),
  component text not null check (component in ('fare','luggage','service_charge')),
  source text not null check (source in ('customer','operator','jms')),
  reason text not null check (length(reason) between 2 and 500),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  decision_note text check (length(decision_note) <= 1000),
  created_at timestamptz not null default now()
);
create index transport_refunds_pending on public.transport_refunds(created_at) where status = 'pending';
create index transport_refunds_booking on public.transport_refunds(booking_id);

create or replace function private.settle_refund(p_refund uuid, p_status text, p_actor uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare rf public.transport_refunds;
begin
  select * into rf from public.transport_refunds where id = p_refund for update;
  if rf.status <> 'pending' then raise exception 'This refund was already decided' using errcode='22023'; end if;
  if p_status = 'approved' then
    perform private.post_journal('transport:refund:pay:' || rf.id, 'transport_refund',
      public.system_ledger_account('transport_refunds_pending', rf.currency),
      private.wallet_ledger_account(rf.user_id, null, rf.currency, 'balance'), rf.amount_minor);
  elsif p_status = 'rejected' then
    perform private.post_journal('transport:refund:retain:' || rf.id, 'transport_refund_retained',
      public.system_ledger_account('transport_refunds_pending', rf.currency),
      public.system_ledger_account('transport_refunds_retained', rf.currency), rf.amount_minor);
  else
    raise exception 'Unknown decision' using errcode='22023';
  end if;
  update public.transport_refunds set status = p_status, decided_by = p_actor, decided_at = now(),
    decision_note = nullif(trim(coalesce(p_note, '')), '') where id = rf.id;
end $$;
revoke all on function private.settle_refund(uuid,text,uuid,text) from public, anon, authenticated;

-- Queue a refund from `p_from` (held fares or service charges). Auto-approved when the
-- booking's policy allows it; otherwise finance decides.
create or replace function private.queue_refund(
  b public.transport_bookings, p_key text, p_amount bigint, p_component text, p_ticket uuid, p_reason text, p_source text
) returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_amount <= 0 then return; end if;
  perform private.post_journal('transport:refund:queue:' || p_key, 'transport_refund_pending',
    public.system_ledger_account(case p_component when 'service_charge' then 'transport_service_charges'
      else 'transport_fares_held' end, b.currency),
    public.system_ledger_account('transport_refunds_pending', b.currency), p_amount);
  insert into public.transport_refunds(booking_id, ticket_id, user_id, currency, amount_minor, component, source, reason)
    values (b.id, p_ticket, b.user_id, b.currency, p_amount, p_component, p_source, left(trim(p_reason), 500))
    returning id into v_id;
  if b.refund_approval = 'auto' then perform private.settle_refund(v_id, 'approved', null, 'Automatic under the cancellation policy'); end if;
end $$;
revoke all on function private.queue_refund(public.transport_bookings,text,bigint,text,uuid,text,text) from public, anon, authenticated;

create or replace function public.decide_transport_refund(p_refund uuid, p_status text, p_actor uuid, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare rf public.transport_refunds; v_cur text;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  if not private.user_has_any_role(p_actor, array['super_admin','finance_officer']::public.app_role[]) then
    raise exception 'Not allowed' using errcode='42501'; end if;
  if p_status = 'rejected' and length(trim(coalesce(p_note, ''))) < 3 then
    raise exception 'Give the reason the refund is refused' using errcode='22023'; end if;
  perform private.settle_refund(p_refund, p_status, p_actor, p_note);
  select * into rf from public.transport_refunds where id = p_refund;
  v_cur := case rf.currency when 'NGN' then '₦' else rf.currency || ' ' end;
  perform private.transport_notify(rf.user_id, 'refund:' || rf.id || ':' || p_status, 'refund_' || p_status,
    case p_status when 'approved' then 'Refund paid' else 'Refund not approved' end,
    case p_status when 'approved'
      then 'Refund ' || rf.reference || ' of ' || v_cur || to_char(rf.amount_minor / 100.0, 'FM999,999,999,990.00') || ' is in your JMS wallet.'
      else 'Refund ' || rf.reference || ' was not approved: ' || trim(p_note) || '. Contact support if you disagree.' end,
    '/app/trips/' || rf.booking_id);
end $$;
revoke all on function public.decide_transport_refund(uuid,text,uuid,text) from public, anon, authenticated;
grant execute on function public.decide_transport_refund(uuid,text,uuid,text) to service_role;

drop function if exists private.refund_booking_amount(public.transport_bookings,text,bigint,bigint);
-- Refund part of the fare or luggage, keeping a fee. Internal.
create or replace function private.refund_booking_amount(
  b public.transport_bookings, p_key text, p_refund bigint, p_fee bigint, p_component text, p_ticket uuid, p_reason text, p_source text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.queue_refund(b, p_key, p_refund, p_component, p_ticket, p_reason, p_source);
  if p_fee > 0 then
    perform private.post_journal('transport:cxlfee:' || p_key, 'transport_cancellation_fee',
      public.system_ledger_account('transport_fares_held', b.currency),
      public.system_ledger_account('transport_cancellation_fees', b.currency), p_fee);
  end if;
  update public.transport_bookings set refunded_minor = refunded_minor + greatest(p_refund, 0), fees_minor = fees_minor + p_fee
    where id = b.id;
end $$;
revoke all on function private.refund_booking_amount(public.transport_bookings,text,bigint,bigint,text,uuid,text,text) from public, anon, authenticated;

-- Cancel one ticket. Customers pay the policy fee; operator or JMS cancellations
-- (p_waive_fee) refund in full. With the last ticket go the luggage fee and the
-- refundable service charge (all of it when the operator or JMS cancels).
create or replace function public.cancel_ticket(p_ticket uuid, p_actor uuid, p_reason text, p_waive_fee boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare tk public.tickets; b public.transport_bookings; t public.trips; v_bps int; v_fee bigint; v_lug_fee bigint;
  v_live int; v_hours numeric; v_source text; v_sc bigint; v_reason text;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into tk from public.tickets where id = p_ticket for update;
  if not found then raise exception 'Ticket not found' using errcode='22023'; end if;
  select * into b from public.transport_bookings where id = tk.booking_id for update;
  select * into t from public.trips where id = tk.trip_id;
  if tk.status = 'cancelled' then return jsonb_build_object('status', 'already_cancelled'); end if;
  if tk.status <> 'valid' then return jsonb_build_object('status', 'not_cancellable'); end if;
  if not p_waive_fee and b.user_id <> p_actor then raise exception 'Not your ticket' using errcode='42501'; end if;
  if not p_waive_fee and t.status not in ('scheduled','boarding') then return jsonb_build_object('status', 'not_cancellable'); end if;
  v_source := case when not p_waive_fee then 'customer'
    when p_actor is not null and private.user_in_operator(p_actor, t.operator_id) then 'operator' else 'jms' end;
  v_reason := coalesce(nullif(trim(p_reason), ''), 'Cancelled');
  v_hours := extract(epoch from (t.departure_at - now())) / 3600.0;
  v_bps := case when p_waive_fee then 0 else public.cancellation_fee_bps(b.cancellation_policy, v_hours) end;
  if v_bps is null then return jsonb_build_object('status', 'not_refundable'); end if;
  v_fee := round(tk.fare_minor * v_bps / 10000.0)::bigint;
  update public.tickets set status = 'cancelled', cancelled_at = now(), refund_minor = tk.fare_minor - v_fee, fee_minor = v_fee
    where id = tk.id;
  update public.trip_seats set state = 'available' where trip_id = tk.trip_id and label = tk.seat_label and state = 'sold';
  perform private.refund_booking_amount(b, tk.id::text, tk.fare_minor - v_fee, v_fee, 'fare', tk.id, v_reason, v_source);
  select count(*) into v_live from public.tickets where booking_id = b.id and status <> 'cancelled';
  if v_live = 0 then
    v_lug_fee := round(b.luggage_fee_minor * v_bps / 10000.0)::bigint;
    select * into b from public.transport_bookings where id = b.id;
    perform private.refund_booking_amount(b, 'luggage:' || b.id, b.luggage_fee_minor - v_lug_fee, v_lug_fee, 'luggage',
      null, v_reason, v_source);
    v_sc := case when p_waive_fee then b.service_charge_minor else b.service_charge_refundable_minor end
      - b.service_charge_refunded_minor;
    if v_sc > 0 then
      perform private.queue_refund(b, 'charge:' || b.id, v_sc, 'service_charge', null, v_reason, v_source);
      update public.transport_bookings set service_charge_refunded_minor = service_charge_refunded_minor + v_sc where id = b.id;
    end if;
    update public.transport_bookings set status = 'cancelled' where id = b.id;
  end if;
  perform private.transport_notify(b.user_id, 'ticket:' || tk.id || ':cancelled', 'ticket_cancelled', 'Ticket cancelled',
    'Ticket ' || tk.reference || ' is cancelled. ' || case
      when tk.fare_minor - v_fee <= 0 then 'No refund applies.'
      when b.refund_approval = 'auto' then 'The refund is back in your JMS wallet.'
      else 'Your refund is with JMS finance for approval and will be paid to your JMS wallet.' end,
    '/app/trips/' || b.id);
  return jsonb_build_object('status', 'cancelled', 'refund_minor', tk.fare_minor - v_fee, 'fee_minor', v_fee,
    'refund_approval', b.refund_approval);
end $$;
revoke all on function public.cancel_ticket(uuid,uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.cancel_ticket(uuid,uuid,text,boolean) to service_role;

-- ---------------------------------------------------------------------------------
-- §7 Earnings with the full breakdown; completion uses fare + luggage only.
-- ---------------------------------------------------------------------------------
alter table public.transport_earnings
  add column customer_paid_minor bigint not null default 0,
  add column service_charge_minor bigint not null default 0,
  add column refunded_minor bigint not null default 0,
  add column fees_minor bigint not null default 0;

create or replace function private.post_trip_earnings(p_trip uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.trips; bk record; v_held bigint; v_comm bigint; v_net bigint;
begin
  select * into t from public.trips where id = p_trip;
  for bk in select * from public.transport_bookings where trip_id = p_trip and status = 'confirmed' for update loop
    v_held := bk.fare_minor + bk.luggage_fee_minor - bk.refunded_minor - bk.fees_minor;
    if v_held > 0 then
      v_comm := round(v_held * bk.commission_bps / 10000.0)::bigint;
      v_net := v_held - v_comm;
      if v_net > 0 then
        perform private.post_journal('transport:earn:' || bk.id, 'transport_operator_earning',
          public.system_ledger_account('transport_fares_held', bk.currency),
          private.wallet_ledger_account(null, t.operator_id, bk.currency, 'transport_payable'), v_net);
      end if;
      if v_comm > 0 then
        perform private.post_journal('transport:comm:' || bk.id, 'transport_commission',
          public.system_ledger_account('transport_fares_held', bk.currency),
          public.system_ledger_account('transport_commission', bk.currency), v_comm);
      end if;
      insert into public.transport_earnings(booking_id, trip_id, operator_id, currency, gross_minor, commission_minor, net_minor,
          customer_paid_minor, service_charge_minor, refunded_minor, fees_minor)
        values (bk.id, p_trip, t.operator_id, bk.currency, v_held, v_comm, v_net, bk.total_minor,
          bk.service_charge_minor - bk.service_charge_refunded_minor, bk.refunded_minor + bk.service_charge_refunded_minor,
          bk.fees_minor)
        on conflict do nothing;
    end if;
    update public.transport_bookings set status = 'completed' where id = bk.id;
    if exists (select 1 from public.tickets where booking_id = bk.id and status = 'boarded') then
      perform private.transport_notify(bk.user_id, 'booking:' || bk.id || ':rate', 'rating_request', 'How was your trip?',
        'Rate ' || t.reference || ': driver, punctuality, safety, cleanliness and service. It takes a minute.',
        '/app/trips/' || bk.id || '#rate');
    end if;
  end loop;
end $$;
revoke all on function private.post_trip_earnings(uuid) from public, anon, authenticated;

create or replace function public.record_trip_event(
  p_trip uuid, p_status text, p_actor uuid, p_source text, p_note text default null,
  p_delay_minutes int default null, p_lat double precision default null, p_lng double precision default null
) returns bigint language plpgsql security definer set search_path = '' as $$
declare t public.trips; v_event bigint; tk record; bk record; v_arr text; v_auto boolean;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into t from public.trips where id = p_trip for update;
  if not found then raise exception 'Trip not found' using errcode='22023'; end if;
  -- 'system' (scheduled jobs) and 'provider' (airline or vessel status feeds) act for JMS.
  if p_source not in ('system','provider') and not private.can_operate_trip(t, p_actor) then
    raise exception 'Not allowed to update this trip' using errcode='42501'; end if;
  if not (p_status = any (public.trip_next_statuses(t.status))) then
    raise exception 'A % trip cannot move to %', replace(t.status, '_', ' '), replace(p_status, '_', ' ') using errcode='22023'; end if;
  if p_status = 'delayed' and (p_delay_minutes is null or length(trim(coalesce(p_note, ''))) < 3) then
    raise exception 'Give the delay in minutes and a reason' using errcode='22023'; end if;
  if p_status = 'cancelled' and length(trim(coalesce(p_note, ''))) < 3 then
    raise exception 'Give a reason for cancelling' using errcode='22023'; end if;
  insert into public.trip_events(trip_id, status, note, delay_minutes, source, actor_id, lat, lng)
    values (p_trip, p_status, nullif(trim(coalesce(p_note, '')), ''), p_delay_minutes, p_source, p_actor, p_lat, p_lng)
    returning id into v_event;
  if p_status = 'delayed' then
    update public.trips set is_delayed = true, delay_minutes = least(4320, delay_minutes + p_delay_minutes),
      delay_reason = trim(p_note), arrival_at = arrival_at + make_interval(mins => p_delay_minutes)
      where id = p_trip;
  else
    update public.trips set status = p_status, is_delayed = false where id = p_trip;
  end if;
  v_arr := (select tm.name from public.transport_routes r join public.terminals tm on tm.id = r.destination_terminal_id where r.id = t.route_id);

  if p_status = 'cancelled' then
    for tk in select id from public.tickets where trip_id = p_trip and status = 'valid' loop
      perform public.cancel_ticket(tk.id, p_actor, 'Trip cancelled: ' || trim(p_note), true);
    end loop;
    update public.trip_seats set state = 'blocked' where trip_id = p_trip;
    update public.seat_holds set status = 'released' where trip_id = p_trip and status = 'active';
    for bk in select distinct user_id, id, refund_approval from public.transport_bookings where trip_id = p_trip loop
      perform private.transport_notify(bk.user_id, 'trip:' || p_trip || ':cancelled', 'trip_cancelled', 'Trip cancelled',
        t.reference || ' has been cancelled: ' || trim(p_note) || '. Your fare is refunded in full to your JMS wallet'
          || case when bk.refund_approval = 'auto' then '.' else ' once JMS finance approves it.' end,
        '/app/trips/' || bk.id, true);
    end loop;
  elsif p_status = 'delayed' then
    perform private.notify_trip_passengers(p_trip, 'trip:' || p_trip || ':delayed:' || v_event, 'trip_delayed', 'Trip delayed',
      t.reference || ' is running about ' || p_delay_minutes || ' minutes late: ' || trim(p_note) || '.');
  elsif p_status = 'boarding' then
    perform private.notify_trip_passengers(p_trip, 'trip:' || p_trip || ':boarding', 'boarding', 'Boarding has started',
      'Boarding for ' || t.reference || ' has started. Have your ticket QR code ready.');
  elsif p_status = 'departed' then
    perform private.notify_trip_passengers(p_trip, 'trip:' || p_trip || ':departed', 'departed', 'Departed',
      t.reference || ' has departed for ' || coalesce(v_arr, 'its destination') || '.');
  elsif p_status = 'in_transit' then
    perform private.notify_trip_passengers(p_trip, 'trip:' || p_trip || ':in_transit', 'in_transit', 'Journey in progress',
      t.reference || ' is on its way. Follow it live in the JMS app.');
  elsif p_status = 'arrived' then
    perform private.notify_trip_passengers(p_trip, 'trip:' || p_trip || ':arrived', 'arrived', 'Arrived',
      t.reference || ' has arrived at ' || coalesce(v_arr, 'its destination') || '.');
  elsif p_status = 'completed' then
    update public.tickets set status = 'no_show' where trip_id = p_trip and status = 'valid';
    perform private.post_trip_earnings(p_trip);
  end if;
  return v_event;
end $$;
revoke all on function public.record_trip_event(uuid,text,uuid,text,text,int,double precision,double precision) from public, anon, authenticated;
grant execute on function public.record_trip_event(uuid,text,uuid,text,text,int,double precision,double precision) to service_role;

-- ---------------------------------------------------------------------------------
-- §7 Automated settlements: statements are prepared on each operator's cycle by the
-- system, then approved and paid by finance (anyone may approve a system statement;
-- a person may never approve their own).
-- ---------------------------------------------------------------------------------
alter table public.operator_settlements alter column created_by drop not null;
alter table public.operator_settlements
  add column service_charge_minor bigint not null default 0,
  add column refunded_minor bigint not null default 0,
  add column customer_paid_minor bigint not null default 0;

create or replace function private.make_settlement(p_operator uuid, p_currency text, p_actor uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_net bigint;
begin
  perform 1 from public.transport_earnings where operator_id = p_operator and currency = p_currency and settlement_id is null for update;
  select coalesce(sum(net_minor), 0) into v_net from public.transport_earnings
    where operator_id = p_operator and currency = p_currency and settlement_id is null;
  if v_net <= 0 then return null; end if;
  insert into public.operator_settlements(reference, operator_id, currency, period_end, trips, gross_minor, commission_minor,
      net_minor, service_charge_minor, refunded_minor, customer_paid_minor, created_by)
    select 'OS-' || lpad(nextval('public.operator_settlement_seq')::text, 6, '0'), p_operator, p_currency, now(),
      count(distinct trip_id), sum(gross_minor), sum(commission_minor), sum(net_minor), sum(service_charge_minor),
      sum(refunded_minor), sum(customer_paid_minor), p_actor
    from public.transport_earnings where operator_id = p_operator and currency = p_currency and settlement_id is null
    returning id into v_id;
  update public.transport_earnings set settlement_id = v_id
    where operator_id = p_operator and currency = p_currency and settlement_id is null;
  return v_id;
end $$;
revoke all on function private.make_settlement(uuid,text,uuid) from public, anon, authenticated;

create or replace function public.create_operator_settlement(p_operator uuid, p_currency text, p_actor uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  if not private.user_has_any_role(p_actor, array['super_admin','finance_officer']::public.app_role[]) then
    raise exception 'Not allowed' using errcode='42501'; end if;
  return private.make_settlement(p_operator, p_currency, p_actor);
end $$;

-- Run by the transport job: one statement per operator and currency whose cycle is due.
create or replace function public.run_due_settlements()
returns int language plpgsql security definer set search_path = '' as $$
declare x record; v_n int := 0; v_last timestamptz; v_every interval;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  for x in select e.operator_id, e.currency, min(e.created_at) as oldest, t.settlement_cycle
      from public.transport_earnings e join public.transport_operators t on t.organization_id = e.operator_id
      where e.settlement_id is null and t.settlement_cycle <> 'manual'
      group by e.operator_id, e.currency, t.settlement_cycle loop
    v_every := case x.settlement_cycle when 'weekly' then interval '7 days' when 'fortnightly' then interval '14 days'
      else interval '1 month' end;
    select max(created_at) into v_last from public.operator_settlements
      where operator_id = x.operator_id and currency = x.currency and status <> 'void';
    if now() - coalesce(v_last, x.oldest) >= v_every then
      if private.make_settlement(x.operator_id, x.currency, null) is not null then v_n := v_n + 1; end if;
    end if;
  end loop;
  return v_n;
end $$;
revoke all on function public.run_due_settlements() from public, anon, authenticated;
grant execute on function public.run_due_settlements() to service_role;

create or replace function public.advance_operator_settlement(p_id uuid, p_status text, p_actor uuid, p_reference text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare s public.operator_settlements;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  if not private.user_has_any_role(p_actor, array['super_admin','finance_officer']::public.app_role[]) then
    raise exception 'Not allowed' using errcode='42501'; end if;
  select * into s from public.operator_settlements where id = p_id for update;
  if not found then raise exception 'Settlement not found' using errcode='22023'; end if;
  if p_status = 'approved' and s.status = 'draft' then
    if s.created_by is not distinct from p_actor then
      raise exception 'Another finance officer must approve this statement' using errcode='42501'; end if;
    perform private.post_journal('transport:settle:' || s.id, 'transport_settlement',
      private.wallet_ledger_account(null, s.operator_id, s.currency, 'transport_payable'),
      public.system_ledger_account('payouts_clearing', s.currency), s.net_minor);
    update public.operator_settlements set status = 'approved', approved_by = p_actor, approved_at = now() where id = p_id;
  elsif p_status = 'paid' and s.status = 'approved' then
    if length(trim(coalesce(p_reference, ''))) < 4 then raise exception 'Enter the transfer reference' using errcode='22023'; end if;
    update public.operator_settlements set status = 'paid', paid_by = p_actor, paid_at = now(), paid_reference = trim(p_reference)
      where id = p_id;
  elsif p_status = 'void' and s.status = 'draft' then
    update public.transport_earnings set settlement_id = null where settlement_id = p_id;
    update public.operator_settlements set status = 'void' where id = p_id;
  else
    raise exception 'A % statement cannot become %', s.status, p_status using errcode='22023';
  end if;
end $$;

-- Departmental revenue: commission, cancellation fees and service charges (net of
-- refunds, which reverse through the ledger), plus logistics.
create or replace function public.department_revenue(p_from timestamptz, p_to timestamptz)
returns table(department text, line text, currency text, amount_minor bigint)
language sql stable security definer set search_path = '' as $$
  select 'transport',
    case when a.code like 'transport_commission_%' then 'commission'
         when a.code like 'transport_service_charges_%' then 'service_charges'
         else 'cancellation_fees' end,
    a.currency, coalesce(sum(e.amount_minor), 0)::bigint
  from public.ledger_accounts a join public.ledger_entries e on e.account_id = a.id
  where a.wallet_id is null and (a.code like 'transport_commission_%' or a.code like 'transport_cancellation_fees_%'
      or a.code like 'transport_service_charges_%')
    and e.created_at >= p_from and e.created_at < p_to
  group by 1, 2, 3
  union all
  select 'logistics', 'shipments', p.currency, coalesce(sum(p.amount_minor), 0)::bigint
  from public.payments p where p.status = 'verified' and p.updated_at >= p_from and p.updated_at < p_to
  group by 1, 2, 3;
$$;
revoke all on function public.department_revenue(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.department_revenue(timestamptz, timestamptz) to service_role;

-- ---------------------------------------------------------------------------------
-- Row Level Security for the new tables.
-- ---------------------------------------------------------------------------------
alter table public.transport_cancellation_policies enable row level security;
alter table public.operator_agreements enable row level security;
alter table public.transport_service_charges enable row level security;
alter table public.transport_integrations enable row level security;
alter table public.transport_refunds enable row level security;

grant select on public.transport_cancellation_policies, public.transport_service_charges to anon, authenticated;
-- Shown to customers before payment (A9 §5, §6).
create policy "anyone reads active policies" on public.transport_cancellation_policies for select to anon, authenticated
  using (is_active or private.is_transport_staff());
create policy "anyone reads active charges" on public.transport_service_charges for select to anon, authenticated
  using (is_active or private.is_transport_staff());

grant select on public.operator_agreements, public.transport_integrations, public.transport_refunds to authenticated;
create policy "operator or staff agreements" on public.operator_agreements for select to authenticated
  using (private.is_org_member(operator_id) or private.is_transport_staff()
    or private.user_has_any_role(auth.uid(), array['finance_officer']::public.app_role[]));
create policy "operator or staff integrations" on public.transport_integrations for select to authenticated
  using (private.is_org_member(operator_id) or private.is_transport_staff());
create policy "own or staff refunds" on public.transport_refunds for select to authenticated
  using (user_id = auth.uid() or private.is_transport_staff()
    or private.user_has_any_role(auth.uid(), array['finance_officer','support_agent']::public.app_role[]));
