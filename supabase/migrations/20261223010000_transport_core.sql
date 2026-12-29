-- Passenger transport (BUILD_PROMPT PART D, Phases 10–17; CLAUDE.md §A9).
--
-- Transport is a separate department. It adds tables and functions and never changes a
-- logistics table's behaviour. Money is integer minor units with a currency (A5.6) and
-- moves only through the double-entry ledger (A5.7):
--   booking     wallet            → transport_fares_held   (unearned fares)
--   cancel      fares_held        → wallet (refund) + transport_cancellation_fees (fee)
--   trip done   fares_held        → operator transport_payable (net) + transport_commission
--   settlement  operator payable  → payouts_clearing
-- Every write function is service-role only and takes the acting user explicitly; the
-- server actions check the session first and write the audit log (A5.11).

-- ---------------------------------------------------------------------------------
-- Roles, claims and staff helpers
-- ---------------------------------------------------------------------------------
create or replace function private.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_any_role(array['super_admin', 'country_admin', 'office_manager', 'operations_manager',
    'finance_officer', 'support_agent', 'partner_manager', 'transport_manager', 'road_transport_manager',
    'sea_transport_manager', 'air_transport_manager', 'logistics_manager', 'dispatch_officer']::public.app_role[]);
$$;

-- Same check for an explicit user (used inside service-role functions).
create or replace function private.user_has_any_role(p_user uuid, rs public.app_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = p_user and role = any (rs));
$$;
revoke all on function private.user_has_any_role(uuid, public.app_role[]) from public, anon, authenticated;

-- Transport managers for one mode (super admin and the all-modes transport manager included).
create or replace function private.user_manages_mode(p_user uuid, p_mode text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.user_has_any_role(p_user, array['super_admin', 'transport_manager']::public.app_role[])
    or (p_mode = 'road' and private.user_has_any_role(p_user, array['road_transport_manager']::public.app_role[]))
    or (p_mode = 'sea' and private.user_has_any_role(p_user, array['sea_transport_manager']::public.app_role[]))
    or (p_mode = 'air' and private.user_has_any_role(p_user, array['air_transport_manager']::public.app_role[]));
$$;
revoke all on function private.user_manages_mode(uuid, text) from public, anon, authenticated;

create or replace function private.is_transport_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_any_role(array['super_admin', 'transport_manager', 'road_transport_manager',
    'sea_transport_manager', 'air_transport_manager', 'finance_officer', 'support_agent']::public.app_role[]);
$$;

alter table public.staff_invites drop constraint if exists staff_invites_roles_check;
alter table public.staff_invites add constraint staff_invites_roles_check check (
  cardinality(roles) > 0
  and roles <@ array['super_admin', 'country_admin', 'office_manager', 'operations_manager',
    'finance_officer', 'support_agent', 'partner_manager', 'transport_manager', 'road_transport_manager',
    'sea_transport_manager', 'air_transport_manager', 'logistics_manager', 'dispatch_officer']::public.app_role[]
);

alter table public.organization_members drop constraint if exists organization_members_role_check;
alter table public.organization_members add constraint organization_members_role_check check (
  role in ('merchant_owner', 'merchant_staff', 'partner_admin', 'partner_staff',
    'transport_partner_admin', 'transport_partner_staff')
);

-- ---------------------------------------------------------------------------------
-- Operators are organisations of kind 'transport_operator' with a transport profile.
-- ---------------------------------------------------------------------------------
create table public.transport_operators (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  modes text[] not null check (cardinality(modes) > 0 and modes <@ array['road','sea','air']),
  operating_licence_number text check (length(operating_licence_number) <= 80),
  insurance_provider text check (length(insurance_provider) <= 120),
  insurance_policy_number text check (length(insurance_policy_number) <= 80),
  insurance_expires_on date,
  contact jsonb not null default '{}'::jsonb check (jsonb_typeof(contact) = 'object'),
  payout_bank_name text check (length(payout_bank_name) <= 120),
  payout_account_number text check (payout_account_number ~ '^[0-9]{10}$'),
  payout_account_name text check (length(payout_account_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger transport_operators_updated_at before update on public.transport_operators
  for each row execute function private.set_updated_at();

create table public.transport_drivers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  operator_id uuid references public.organizations(id),
  full_name text not null check (length(full_name) between 2 and 120),
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  modes text[] not null default '{road}' check (cardinality(modes) > 0 and modes <@ array['road','sea','air']),
  licence_number text not null check (length(licence_number) between 3 and 40),
  licence_class text check (length(licence_class) <= 20),
  licence_expires_on date not null,
  emergency_contact_name text not null check (length(emergency_contact_name) between 2 and 120),
  emergency_contact_phone text not null check (emergency_contact_phone ~ '^\+[1-9][0-9]{7,14}$'),
  status public.approval_status not null default 'submitted',
  review_note text check (length(review_note) <= 2000),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index transport_drivers_operator on public.transport_drivers(operator_id);
create trigger transport_drivers_updated_at before update on public.transport_drivers
  for each row execute function private.set_updated_at();

-- Claims mirror gains driver and operator approvals.
create or replace function private.sync_user_claims(uid uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_roles jsonb;
  v_approvals jsonb;
begin
  if uid is null then return; end if;
  select coalesce(jsonb_agg(distinct r.role), '[]'::jsonb) into v_roles
    from public.user_roles r where r.user_id = uid;
  select jsonb_strip_nulls(jsonb_build_object(
    'rider', (select status::text from public.rider_applications where user_id = uid),
    'merchant', (select o.status::text from public.organization_members m join public.organizations o on o.id = m.organization_id
                 where m.user_id = uid and o.kind = 'merchant' order by o.created_at limit 1),
    'partner', (select o.status::text from public.organization_members m join public.organizations o on o.id = m.organization_id
                where m.user_id = uid and o.kind = 'partner' order by o.created_at limit 1),
    'operator', (select o.status::text from public.organization_members m join public.organizations o on o.id = m.organization_id
                where m.user_id = uid and o.kind = 'transport_operator' order by o.created_at limit 1),
    'driver', (select status::text from public.transport_drivers where user_id = uid)
  )) into v_approvals;
  update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object('roles', v_roles, 'approvals', v_approvals)
    where id = uid;
end;
$$;
revoke all on function private.sync_user_claims(uuid) from public, anon, authenticated;

create or replace function private.on_organization_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare m record;
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.kind in ('partner', 'transport_operator') and new.status = 'approved' then
      insert into public.user_roles (user_id, role, granted_by)
        select user_id, role, new.reviewed_by from public.organization_members where organization_id = new.id
        on conflict do nothing;
    end if;
    for m in select user_id from public.organization_members where organization_id = new.id loop
      perform private.sync_user_claims(m.user_id);
    end loop;
  end if;
  return null;
end;
$$;

create or replace function private.on_driver_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'DELETE' and new.status = 'approved' then
    insert into public.user_roles (user_id, role, granted_by) values (new.user_id, 'driver', new.reviewed_by)
      on conflict do nothing;
  end if;
  perform private.sync_user_claims(coalesce(new.user_id, old.user_id));
  return null;
end;
$$;
create trigger sync_claims after insert or update or delete on public.transport_drivers
  for each row execute function private.on_driver_change();

-- Operator staff of an approved operator, checked for an explicit user.
create or replace function private.user_in_operator(p_user uuid, p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organization_members m join public.organizations o on o.id = m.organization_id
    where m.user_id = p_user and m.organization_id = p_org and o.kind = 'transport_operator');
$$;
revoke all on function private.user_in_operator(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------
-- Services and the activation gate (A9 rule 2)
-- ---------------------------------------------------------------------------------
create table public.transport_services (
  id text primary key check (id ~ '^[a-z]+_[a-z]{2}$'),
  mode text not null check (mode in ('road','sea','air')),
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  name text not null check (length(name) between 2 and 120),
  status text not null default 'draft' check (status in ('draft','pending_compliance','active','suspended')),
  status_note text check (length(status_note) <= 2000),
  activated_by uuid references auth.users(id),
  activated_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (mode, country_code)
);
create trigger transport_services_updated_at before update on public.transport_services
  for each row execute function private.set_updated_at();

create table public.transport_compliance_items (
  id uuid primary key default gen_random_uuid(),
  service_id text not null references public.transport_services(id) on delete cascade,
  code text not null check (code ~ '^[a-z0-9_]{3,60}$'),
  label text not null check (length(label) between 3 and 200),
  description text check (length(description) <= 2000),
  required boolean not null default true,
  -- True until JMS confirms this item belongs on the regulatory list (docs/placeholders.md row 52).
  is_placeholder boolean not null default true,
  signed_off_by uuid references auth.users(id),
  signed_off_at timestamptz,
  evidence_note text check (length(evidence_note) <= 2000),
  position int not null default 0,
  unique (service_id, code)
);

insert into public.transport_services(id, mode, country_code, name) values
  ('road_ng', 'road', 'NG', 'Road travel, Nigeria'),
  ('sea_ng', 'sea', 'NG', 'Sea and waterway travel, Nigeria'),
  ('air_ng', 'air', 'NG', 'Air travel, Nigeria')
on conflict do nothing;

insert into public.transport_compliance_items(service_id, code, label, description, position)
select s.id, i.code, i.label, i.description, i.position from public.transport_services s
cross join (values
  ('operator_permits', 'Operating permits confirmed for every operator', 'Which state and federal permits each operator must hold. [PLACEHOLDER]', 1),
  ('passenger_insurance', 'Passenger liability insurance in force', 'Minimum cover and approved insurers. [PLACEHOLDER]', 2),
  ('inspection_regime', 'Vehicle or vessel inspection regime agreed', 'Inspection body and frequency. [PLACEHOLDER]', 3),
  ('driver_vetting', 'Driver or crew licence and background checks defined', 'Licence classes and checks required. [PLACEHOLDER]', 4),
  ('terms_of_carriage', 'Terms of carriage reviewed by a lawyer', 'Published before launch. [PLACEHOLDER]', 5),
  ('emergency_procedure', 'Emergency and incident response procedure', 'Who is called, and how fast, when a safety incident is reported. [PLACEHOLDER]', 6),
  ('fares_and_policy', 'Fares, commission and cancellation policy confirmed', 'From the client (D4 items 5–7). [PLACEHOLDER]', 7)
) as i(code, label, description, position)
on conflict do nothing;

insert into public.transport_compliance_items(service_id, code, label, description, position) values
  ('sea_ng', 'lifesaving_equipment', 'Life jackets and lifesaving equipment checked per trip', 'Regulator requirements for passenger vessels. [PLACEHOLDER]', 8),
  ('air_ng', 'air_model_accreditation', 'Air model decided and accreditation held', 'Airline agent (IATA/GDS) or charter from licensed operators (D4 item 10). [PLACEHOLDER]', 8)
on conflict do nothing;

create or replace function public.sign_off_compliance_item(p_item uuid, p_actor uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare i public.transport_compliance_items; s public.transport_services;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into i from public.transport_compliance_items where id = p_item for update;
  if not found then raise exception 'Checklist item not found' using errcode='22023'; end if;
  select * into s from public.transport_services where id = i.service_id;
  if not private.user_manages_mode(p_actor, s.mode) then raise exception 'Not allowed' using errcode='42501'; end if;
  if i.is_placeholder then
    raise exception 'This item is still a placeholder: confirm the requirement with JMS first' using errcode='22023'; end if;
  if length(trim(coalesce(p_note, ''))) < 3 then raise exception 'Record the evidence' using errcode='22023'; end if;
  update public.transport_compliance_items set signed_off_by = p_actor, signed_off_at = now(), evidence_note = trim(p_note)
    where id = p_item;
end $$;
revoke all on function public.sign_off_compliance_item(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.sign_off_compliance_item(uuid,uuid,text) to service_role;

create or replace function public.set_transport_service_status(p_service text, p_status text, p_actor uuid, p_note text)
returns text language plpgsql security definer set search_path = '' as $$
declare s public.transport_services; v_open int;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into s from public.transport_services where id = p_service for update;
  if not found then raise exception 'Service not found' using errcode='22023'; end if;
  if not private.user_manages_mode(p_actor, s.mode) then raise exception 'Not allowed' using errcode='42501'; end if;
  if p_status not in ('draft','pending_compliance','active','suspended') then
    raise exception 'Unknown status' using errcode='22023'; end if;
  if p_status = 'active' then
    select count(*) into v_open from public.transport_compliance_items
      where service_id = p_service and required and (is_placeholder or signed_off_at is null);
    if v_open > 0 then return 'checklist_incomplete'; end if;
  end if;
  if p_status = 'suspended' and length(trim(coalesce(p_note, ''))) < 3 then
    raise exception 'Give a reason for suspending' using errcode='22023'; end if;
  update public.transport_services set status = p_status, status_note = nullif(trim(coalesce(p_note, '')), ''),
    activated_by = case when p_status = 'active' then p_actor else activated_by end,
    activated_at = case when p_status = 'active' then now() else activated_at end
  where id = p_service;
  return p_status;
end $$;
revoke all on function public.set_transport_service_status(text,text,uuid,text) from public, anon, authenticated;
grant execute on function public.set_transport_service_status(text,text,uuid,text) to service_role;

-- Changing a confirmed checklist item clears its sign-off.
create or replace function private.compliance_item_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.label is distinct from old.label or new.description is distinct from old.description
     or new.required is distinct from old.required or (new.is_placeholder and not old.is_placeholder) then
    new.signed_off_by := null; new.signed_off_at := null; new.evidence_note := null;
  end if;
  return new;
end $$;
create trigger compliance_item_changed before update on public.transport_compliance_items
  for each row execute function private.compliance_item_changed();

-- A service can't stay active once its checklist is no longer complete.
create or replace function private.compliance_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.transport_compliance_items
             where service_id = coalesce(new.service_id, old.service_id) and required
               and (is_placeholder or signed_off_at is null)) then
    update public.transport_services set status = 'pending_compliance',
      status_note = 'Checklist changed: sign-off needed again'
    where id = coalesce(new.service_id, old.service_id) and status = 'active';
  end if;
  return null;
end $$;
create trigger compliance_guard after insert or update or delete on public.transport_compliance_items
  for each row execute function private.compliance_guard();

-- ---------------------------------------------------------------------------------
-- Terminals, seat layouts, vehicles
-- ---------------------------------------------------------------------------------
create table public.terminals (
  id uuid primary key default gen_random_uuid(),
  mode text not null check (mode in ('road','sea','air')),
  name text not null check (length(name) between 2 and 120),
  city_id text not null references public.cities(id),
  address text not null check (length(address) between 3 and 300),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  code text check (code ~ '^[A-Z0-9]{2,8}$'),
  hours text check (length(hours) <= 200),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index terminals_city on public.terminals(city_id, mode);

create table public.seat_layouts (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(name) between 2 and 80),
  mode text not null check (mode in ('road','sea','air')),
  rows int not null check (rows between 1 and 80),
  cols int not null check (cols between 1 and 12),
  -- [{ "label": "1A", "row": 1, "col": 1, "class": "standard" }]
  seats jsonb not null check (jsonb_typeof(seats) = 'array' and jsonb_array_length(seats) between 1 and 600),
  created_at timestamptz not null default now()
);

-- Generic layout templates (shapes only, not business facts).
create or replace function private.grid_seats(p_rows int, p_cols int, p_skip_col int, p_class text)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_agg(jsonb_build_object('label', r::text || chr(64 + c - case when p_skip_col > 0 and c > p_skip_col then 1 else 0 end),
    'row', r, 'col', c, 'class', p_class) order by r, c)
  from generate_series(1, p_rows) r cross join generate_series(1, p_cols) c
  where p_skip_col = 0 or c <> p_skip_col;
$$;
insert into public.seat_layouts(name, mode, rows, cols, seats) values
  ('Car, 4 passenger seats', 'road', 2, 2, private.grid_seats(2, 2, 0, 'standard')),
  ('Minibus, 14 seats (3 across)', 'road', 5, 4, private.grid_seats(5, 4, 3, 'standard') - 14),
  ('Coach, 44 seats (2+2)', 'road', 11, 5, private.grid_seats(11, 5, 3, 'standard')),
  ('Passenger boat, 24 seats', 'sea', 6, 5, private.grid_seats(6, 5, 3, 'standard')),
  ('Small aircraft, 30 seats (2+1)', 'air', 10, 4, private.grid_seats(10, 4, 3, 'economy'))
on conflict do nothing;

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.organizations(id) on delete cascade,
  mode text not null check (mode in ('road','sea','air')),
  kind text not null check (kind in ('car','minibus','bus','coach','boat','ferry','aircraft')),
  make_model text not null check (length(make_model) between 2 and 120),
  registration text not null check (length(registration) between 2 and 30),
  name text check (length(name) <= 80),
  seat_layout_id uuid not null references public.seat_layouts(id),
  amenities text[] not null default '{}',
  has_gps boolean not null default false,
  status public.approval_status not null default 'submitted',
  review_note text check (length(review_note) <= 2000),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (mode, registration)
);
create index vehicles_operator on public.vehicles(operator_id);
create trigger vehicles_updated_at before update on public.vehicles for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------------
-- Documents (identity, licence, vehicle papers, insurance) with expiry
-- ---------------------------------------------------------------------------------
create table public.transport_required_documents (
  subject_type text not null check (subject_type in ('operator','vehicle','driver')),
  mode text not null check (mode in ('road','sea','air')),
  kind text not null check (kind ~ '^[a-z_]{3,40}$'),
  label text not null check (length(label) between 3 and 120),
  expires boolean not null default true,
  primary key (subject_type, mode, kind)
);
insert into public.transport_required_documents(subject_type, mode, kind, label, expires) values
  ('operator','road','operating_licence','Operating licence or permit', true),
  ('operator','road','insurance_certificate','Passenger liability insurance', true),
  ('operator','road','cac_certificate','Company registration certificate', false),
  ('operator','sea','operating_licence','Waterways operating licence', true),
  ('operator','sea','insurance_certificate','Passenger liability insurance', true),
  ('operator','sea','cac_certificate','Company registration certificate', false),
  ('operator','air','operating_licence','Air operator certificate or agency accreditation', true),
  ('operator','air','insurance_certificate','Passenger liability insurance', true),
  ('operator','air','cac_certificate','Company registration certificate', false),
  ('vehicle','road','vehicle_registration','Vehicle registration papers', true),
  ('vehicle','road','roadworthiness','Roadworthiness certificate', true),
  ('vehicle','road','insurance_certificate','Vehicle insurance', true),
  ('vehicle','sea','vessel_licence','Vessel registration and licence', true),
  ('vehicle','sea','safety_certificate','Safety and lifesaving equipment certificate', true),
  ('vehicle','sea','insurance_certificate','Vessel insurance', true),
  ('vehicle','air','airworthiness','Certificate of airworthiness', true),
  ('vehicle','air','insurance_certificate','Aircraft insurance', true),
  ('driver','road','drivers_licence','Driver''s licence', true),
  ('driver','road','id_card','Government ID', true),
  ('driver','sea','boat_master_licence','Boat master or coxswain licence', true),
  ('driver','sea','id_card','Government ID', true),
  ('driver','air','pilot_licence','Pilot licence', true),
  ('driver','air','id_card','Government ID', true)
on conflict do nothing;

create table public.transport_documents (
  id uuid primary key default gen_random_uuid(),
  subject_type text not null check (subject_type in ('operator','vehicle','driver')),
  subject_id uuid not null,
  kind text not null check (kind ~ '^[a-z_]{3,40}$'),
  storage_path text not null unique check (split_part(storage_path, '/', 1) = subject_id::text),
  content_type text not null check (content_type in ('image/jpeg','image/png','image/webp','application/pdf')),
  size_bytes int not null check (size_bytes between 1 and 10485760),
  number text check (length(number) <= 80),
  expires_on date,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','expired')),
  review_note text check (length(review_note) <= 1000),
  uploaded_by uuid not null references auth.users(id),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index transport_documents_subject on public.transport_documents(subject_type, subject_id, kind, created_at desc);
create index transport_documents_pending on public.transport_documents(created_at) where status = 'pending';
create index transport_documents_expiry on public.transport_documents(expires_on) where status = 'accepted';

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
  values ('transport-docs', 'transport-docs', false, 10485760, array['image/jpeg','image/png','image/webp','application/pdf'])
  on conflict (id) do nothing;
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
  values ('transport-evidence', 'transport-evidence', false, 10485760, array['image/jpeg','image/png','image/webp','application/pdf'])
  on conflict (id) do nothing;

-- Every required document kind has an accepted, unexpired file.
create or replace function private.documents_complete(p_subject_type text, p_subject uuid, p_mode text)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.transport_required_documents r
    where r.subject_type = p_subject_type and r.mode = p_mode
      and not exists (
        select 1 from public.transport_documents d
        where d.subject_type = p_subject_type and d.subject_id = p_subject and d.kind = r.kind
          and d.status = 'accepted' and (not r.expires or (d.expires_on is not null and d.expires_on >= current_date))
      )
  );
$$;
revoke all on function private.documents_complete(text, uuid, text) from public, anon, authenticated;

create or replace function public.operator_eligible(p_operator uuid, p_mode text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organizations o join public.transport_operators t on t.organization_id = o.id
    where o.id = p_operator and o.kind = 'transport_operator' and o.status = 'approved' and p_mode = any (t.modes)
  ) and private.documents_complete('operator', p_operator, p_mode);
$$;

create or replace function public.vehicle_eligible(p_vehicle uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vehicles v where v.id = p_vehicle and v.status = 'approved'
      and public.operator_eligible(v.operator_id, v.mode) and private.documents_complete('vehicle', v.id, v.mode));
$$;

create or replace function public.driver_eligible(p_driver uuid, p_mode text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.transport_drivers d where d.id = p_driver and d.status = 'approved'
      and p_mode = any (d.modes) and d.licence_expires_on >= current_date
      and (d.operator_id is null or public.operator_eligible(d.operator_id, p_mode))
      and private.documents_complete('driver', d.id, p_mode));
$$;
revoke all on function public.operator_eligible(uuid, text), public.vehicle_eligible(uuid), public.driver_eligible(uuid, text)
  from public, anon, authenticated;
grant execute on function public.operator_eligible(uuid, text), public.vehicle_eligible(uuid), public.driver_eligible(uuid, text)
  to service_role;

-- Nightly: accepted documents past expiry become 'expired' (which makes the subject
-- ineligible straight away). Returns the documents expiring in 30, 14 or 3 days, and
-- those that just expired, so the job can warn the owners.
create or replace function public.transport_document_expiry_sweep()
returns table(document_id uuid, subject_type text, subject_id uuid, kind text, expires_on date, state text)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  return query
    with expired as (
      update public.transport_documents d set status = 'expired'
      where d.status = 'accepted' and d.expires_on is not null and d.expires_on < current_date
      returning d.id, d.subject_type, d.subject_id, d.kind, d.expires_on
    )
    select e.id, e.subject_type, e.subject_id, e.kind, e.expires_on, 'expired'::text from expired e
    union all
    select d.id, d.subject_type, d.subject_id, d.kind, d.expires_on, 'expiring'::text from public.transport_documents d
    where d.status = 'accepted' and d.expires_on - current_date in (30, 14, 3);
end $$;
revoke all on function public.transport_document_expiry_sweep() from public, anon, authenticated;
grant execute on function public.transport_document_expiry_sweep() to service_role;

-- ---------------------------------------------------------------------------------
-- Routes and fares
-- ---------------------------------------------------------------------------------
create table public.transport_routes (
  id uuid primary key default gen_random_uuid(),
  service_id text not null references public.transport_services(id),
  origin_terminal_id uuid not null references public.terminals(id),
  destination_terminal_id uuid not null references public.terminals(id),
  distance_km int check (distance_km between 1 and 20000),
  duration_minutes int not null check (duration_minutes between 5 and 4320),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (origin_terminal_id <> destination_terminal_id),
  unique (service_id, origin_terminal_id, destination_terminal_id)
);

create table public.fare_rules (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.transport_routes(id) on delete cascade,
  operator_id uuid not null references public.organizations(id),
  seat_class text not null default 'standard' check (seat_class ~ '^[a-z_]{3,20}$'),
  currency text not null check (currency in ('NGN','GHS')),
  adult_fare_minor bigint not null check (adult_fare_minor > 0),
  child_fare_bps int not null default 10000 check (child_fare_bps between 0 and 10000),
  infant_fare_minor bigint not null default 0 check (infant_fare_minor >= 0),
  free_luggage_kg int not null default 0 check (free_luggage_kg between 0 and 200),
  excess_luggage_per_kg_minor bigint not null default 0 check (excess_luggage_per_kg_minor >= 0),
  commission_bps int not null check (commission_bps between 0 and 10000),
  -- [{ "min_hours": 24, "fee_bps": 1000 }, { "min_hours": 2, "fee_bps": 5000 }]: the fee of the
  -- tier with the largest min_hours not above the hours left. No tier: no refund.
  cancellation_policy jsonb not null default '[{"min_hours":24,"fee_bps":1000},{"min_hours":2,"fee_bps":5000}]'::jsonb
    check (jsonb_typeof(cancellation_policy) = 'array'),
  -- Bookings are refused while true: fares and policy must come from JMS (D4 items 5–7).
  is_placeholder boolean not null default true,
  is_active boolean not null default true,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  unique (route_id, operator_id, seat_class)
);
create trigger fare_rules_updated_at before update on public.fare_rules for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------------
-- Trips and seat inventory (A9 rule 3)
-- ---------------------------------------------------------------------------------
create sequence public.trip_seq;
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('TRP-' || lpad(nextval('public.trip_seq')::text, 6, '0')),
  route_id uuid not null references public.transport_routes(id),
  operator_id uuid not null references public.organizations(id),
  vehicle_id uuid not null references public.vehicles(id),
  driver_id uuid not null references public.transport_drivers(id),
  mode text not null check (mode in ('road','sea','air')),
  departure_at timestamptz not null,
  arrival_at timestamptz not null,
  -- Derived from trip_events by record_trip_event(); never written directly.
  status text not null default 'scheduled' check (status in
    ('scheduled','boarding','boarding_completed','departed','in_transit','arrived','completed','cancelled')),
  is_delayed boolean not null default false,
  delay_minutes int not null default 0 check (delay_minutes between 0 and 4320),
  delay_reason text check (length(delay_reason) <= 500),
  external_ref text check (length(external_ref) <= 40),
  seats_total int not null check (seats_total > 0),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (arrival_at > departure_at)
);
create index trips_search on public.trips(route_id, departure_at) where status in ('scheduled','boarding');
create index trips_driver on public.trips(driver_id, departure_at);
create index trips_operator on public.trips(operator_id, departure_at desc);
create trigger trips_updated_at before update on public.trips for each row execute function private.set_updated_at();

create table public.trip_seats (
  trip_id uuid not null references public.trips(id) on delete cascade,
  label text not null check (length(label) between 1 and 8),
  seat_class text not null,
  row_no int not null,
  col_no int not null,
  state text not null default 'available' check (state in ('available','held','sold','blocked')),
  hold_id uuid,
  hold_expires_at timestamptz,
  primary key (trip_id, label)
);

create table public.seat_holds (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  seats text[] not null check (cardinality(seats) between 1 and 10),
  expires_at timestamptz not null,
  status text not null default 'active' check (status in ('active','converted','released')),
  created_at timestamptz not null default now()
);
create index seat_holds_user on public.seat_holds(user_id, trip_id) where status = 'active';

create sequence public.transport_booking_seq;
create table public.transport_bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid not null references auth.users(id),
  trip_id uuid not null references public.trips(id),
  hold_id uuid not null unique references public.seat_holds(id),
  idempotency_key text not null unique check (length(idempotency_key) between 8 and 100),
  status text not null default 'confirmed' check (status in ('confirmed','cancelled','completed')),
  currency text not null check (currency in ('NGN','GHS')),
  fare_minor bigint not null check (fare_minor >= 0),
  luggage_grams int not null default 0 check (luggage_grams between 0 and 1000000),
  luggage_pieces int not null default 0 check (luggage_pieces between 0 and 50),
  luggage_fee_minor bigint not null default 0 check (luggage_fee_minor >= 0),
  total_minor bigint not null check (total_minor > 0 and total_minor = fare_minor + luggage_fee_minor),
  commission_bps int not null,
  cancellation_policy jsonb not null,
  fare_rule_id uuid not null references public.fare_rules(id),
  refunded_minor bigint not null default 0 check (refunded_minor >= 0),
  fees_minor bigint not null default 0 check (fees_minor >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (refunded_minor + fees_minor <= total_minor)
);
create index transport_bookings_user on public.transport_bookings(user_id, created_at desc);
create index transport_bookings_trip on public.transport_bookings(trip_id);
create trigger transport_bookings_updated_at before update on public.transport_bookings
  for each row execute function private.set_updated_at();

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  booking_id uuid not null references public.transport_bookings(id),
  trip_id uuid not null references public.trips(id),
  seat_label text not null,
  passenger_type text not null check (passenger_type in ('adult','child','infant')),
  passenger_name text not null check (length(passenger_name) between 2 and 120),
  passenger_phone text check (passenger_phone ~ '^\+[1-9][0-9]{7,14}$'),
  id_type text check (id_type in ('nin','international_passport','drivers_licence','voters_card','ghana_card')),
  id_last4 text check (id_last4 ~ '^[A-Za-z0-9]{4}$'),
  emergency_contact_name text not null check (length(emergency_contact_name) between 2 and 120),
  emergency_contact_phone text not null check (emergency_contact_phone ~ '^\+[1-9][0-9]{7,14}$'),
  fare_minor bigint not null check (fare_minor >= 0),
  status text not null default 'valid' check (status in ('valid','boarded','no_show','cancelled')),
  boarded_at timestamptz,
  boarded_by uuid references auth.users(id),
  cancelled_at timestamptz,
  refund_minor bigint not null default 0,
  fee_minor bigint not null default 0,
  created_at timestamptz not null default now()
);
-- Final guard against double booking: one live ticket per seat per trip.
create unique index tickets_one_per_seat on public.tickets(trip_id, seat_label) where status <> 'cancelled';
create index tickets_booking on public.tickets(booking_id);

-- ---------------------------------------------------------------------------------
-- Trip events: append-only (A9 rule 6)
-- ---------------------------------------------------------------------------------
create table public.trip_events (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips(id),
  status text not null check (status in
    ('scheduled','boarding','boarding_completed','departed','in_transit','arrived','completed','cancelled','delayed')),
  note text check (length(note) <= 1000),
  delay_minutes int check (delay_minutes between 1 and 4320),
  source text not null check (source in ('driver','operator','staff','system','provider')),
  actor_id uuid references auth.users(id),
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now()
);
create index trip_events_trip on public.trip_events(trip_id, id);
create trigger trip_events_append_only before update or delete on public.trip_events
  for each row execute function private.reject_mutation();

create table public.trip_locations (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips(id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  heading real,
  speed_kmh real,
  accuracy_m real,
  recorded_at timestamptz not null default now()
);
create index trip_locations_trip on public.trip_locations(trip_id, recorded_at desc);

-- ---------------------------------------------------------------------------------
-- Notifications outbox for transport (push, SMS, email, WhatsApp). Drained by
-- src/server/transport/notify.ts; in-app rows go to public.notifications.
-- ---------------------------------------------------------------------------------
create table public.transport_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_key text not null check (length(source_key) between 3 and 200),
  kind text not null check (length(kind) between 3 and 40),
  title text not null check (length(title) between 1 and 120),
  body text not null check (length(body) between 1 and 600),
  href text not null check (href ~ '^/'),
  urgent boolean not null default false,
  sent_channels text[] not null default '{}',
  attempts int not null default 0,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, source_key)
);
create index transport_notices_pending on public.transport_notices(created_at) where done_at is null;

create or replace function private.transport_notify(
  p_user uuid, p_key text, p_kind text, p_title text, p_body text, p_href text, p_urgent boolean default false
) returns void language sql security definer set search_path = '' as $$
  insert into public.transport_notices(user_id, source_key, kind, title, body, href, urgent)
  values (p_user, p_key, p_kind, left(p_title, 120), left(p_body, 600), p_href, p_urgent)
  on conflict (user_id, source_key) do nothing;
$$;
revoke all on function private.transport_notify(uuid,text,text,text,text,text,boolean) from public, anon, authenticated;

-- Notify everyone holding a live ticket on a trip (one notice per booking owner).
create or replace function private.notify_trip_passengers(p_trip uuid, p_key text, p_kind text, p_title text, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare b record;
begin
  for b in select distinct bk.user_id, bk.id from public.transport_bookings bk
           where bk.trip_id = p_trip and bk.status = 'confirmed'
             and exists (select 1 from public.tickets t where t.booking_id = bk.id and t.status in ('valid','boarded')) loop
    perform private.transport_notify(b.user_id, p_key, p_kind, p_title, p_body, '/app/trips/' || b.id::text);
  end loop;
end $$;
revoke all on function private.notify_trip_passengers(uuid,text,text,text,text) from public, anon, authenticated;

-- WhatsApp trip updates need the passenger's opt-in (WhatsApp Business policy).
alter table public.profiles add column if not exists whatsapp_opt_in_at timestamptz;

-- ---------------------------------------------------------------------------------
-- Ledger accounts
-- ---------------------------------------------------------------------------------
insert into public.ledger_accounts(code, currency) values
  ('transport_fares_held_ngn','NGN'), ('transport_fares_held_ghs','GHS'),
  ('transport_commission_ngn','NGN'), ('transport_commission_ghs','GHS'),
  ('transport_cancellation_fees_ngn','NGN'), ('transport_cancellation_fees_ghs','GHS')
on conflict do nothing;

-- ---------------------------------------------------------------------------------
-- Scheduling: a trip needs an active service, route, eligible operator, vehicle and
-- driver, and a driver and vehicle free at that time.
-- ---------------------------------------------------------------------------------
create or replace function public.create_trip(
  p_route uuid, p_vehicle uuid, p_driver uuid, p_departure timestamptz, p_actor uuid, p_external_ref text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare r public.transport_routes; s public.transport_services; v public.vehicles; d public.transport_drivers;
  l public.seat_layouts; v_id uuid; v_arrival timestamptz;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into r from public.transport_routes where id = p_route;
  if not found or not r.is_active then raise exception 'Route is not active' using errcode='22023'; end if;
  select * into s from public.transport_services where id = r.service_id;
  if s.status <> 'active' then raise exception 'The % service is not active yet', s.mode using errcode='22023'; end if;
  select * into v from public.vehicles where id = p_vehicle;
  if not found or v.mode <> s.mode then raise exception 'Vehicle does not run this mode' using errcode='22023'; end if;
  if not (private.user_manages_mode(p_actor, s.mode) or private.user_in_operator(p_actor, v.operator_id)) then
    raise exception 'Not allowed' using errcode='42501'; end if;
  if not public.vehicle_eligible(p_vehicle) then
    raise exception 'Vehicle or its operator is not approved, or a document is missing or expired' using errcode='22023'; end if;
  select * into d from public.transport_drivers where id = p_driver;
  if not found or not public.driver_eligible(p_driver, s.mode) then
    raise exception 'Driver is not approved, or a licence or document is missing or expired' using errcode='22023'; end if;
  if d.operator_id is not null and d.operator_id <> v.operator_id then
    raise exception 'Driver works for another operator' using errcode='22023'; end if;
  if p_departure <= now() then raise exception 'Departure must be in the future' using errcode='22023'; end if;
  v_arrival := p_departure + make_interval(mins => r.duration_minutes);
  if exists (select 1 from public.trips t where t.status not in ('completed','cancelled')
             and (t.driver_id = p_driver or t.vehicle_id = p_vehicle)
             and tstzrange(t.departure_at, t.arrival_at + interval '30 minutes') && tstzrange(p_departure, v_arrival + interval '30 minutes')) then
    raise exception 'Driver or vehicle already has a trip at that time' using errcode='22023'; end if;
  select * into l from public.seat_layouts where id = v.seat_layout_id;
  insert into public.trips(route_id, operator_id, vehicle_id, driver_id, mode, departure_at, arrival_at, seats_total, created_by, external_ref)
    values (p_route, v.operator_id, p_vehicle, p_driver, s.mode, p_departure, v_arrival, jsonb_array_length(l.seats), p_actor,
      nullif(trim(coalesce(p_external_ref, '')), ''))
    returning id into v_id;
  insert into public.trip_seats(trip_id, label, seat_class, row_no, col_no)
    select v_id, e->>'label', coalesce(e->>'class', 'standard'), (e->>'row')::int, (e->>'col')::int
    from jsonb_array_elements(l.seats) e;
  insert into public.trip_events(trip_id, status, source, actor_id) values (v_id, 'scheduled', 'operator', p_actor);
  return v_id;
end $$;
revoke all on function public.create_trip(uuid,uuid,uuid,timestamptz,uuid,text) from public, anon, authenticated;
grant execute on function public.create_trip(uuid,uuid,uuid,timestamptz,uuid,text) to service_role;

-- Release holds past expiry (also done lazily inside hold_seats).
create or replace function public.release_expired_seat_holds()
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.trip_seats set state = 'available', hold_id = null, hold_expires_at = null
    where state = 'held' and hold_expires_at < now();
  update public.seat_holds set status = 'released' where status = 'active' and expires_at < now();
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.release_expired_seat_holds() from public, anon, authenticated;
grant execute on function public.release_expired_seat_holds() to service_role;

-- Hold seats for 10 minutes. The seat rows are locked, so two buyers can never both
-- hold the same seat; a user's earlier hold on the same trip is released.
create or replace function public.hold_seats(p_trip uuid, p_user uuid, p_seats text[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare t public.trips; v_hold uuid; v_free int; v_old uuid;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  if p_seats is null or cardinality(p_seats) not between 1 and 10
     or cardinality(p_seats) <> (select count(distinct x) from unnest(p_seats) x) then
    raise exception 'Choose between 1 and 10 different seats' using errcode='22023'; end if;
  select * into t from public.trips where id = p_trip;
  if not found or t.status not in ('scheduled','boarding') or t.departure_at <= now() then
    raise exception 'This trip is no longer open for booking' using errcode='22023'; end if;
  for v_old in select id from public.seat_holds where trip_id = p_trip and user_id = p_user and status = 'active' loop
    update public.trip_seats set state = 'available', hold_id = null, hold_expires_at = null where hold_id = v_old and state = 'held';
    update public.seat_holds set status = 'released' where id = v_old;
  end loop;
  perform 1 from public.trip_seats where trip_id = p_trip and label = any (p_seats) order by label for update;
  select count(*) into v_free from public.trip_seats
    where trip_id = p_trip and label = any (p_seats)
      and (state = 'available' or (state = 'held' and hold_expires_at < now()));
  if v_free <> cardinality(p_seats) then raise exception 'seat_unavailable' using errcode='P0001'; end if;
  insert into public.seat_holds(trip_id, user_id, seats, expires_at)
    values (p_trip, p_user, p_seats, now() + interval '10 minutes') returning id into v_hold;
  update public.trip_seats set state = 'held', hold_id = v_hold, hold_expires_at = now() + interval '10 minutes'
    where trip_id = p_trip and label = any (p_seats);
  return v_hold;
end $$;
revoke all on function public.hold_seats(uuid,uuid,text[]) from public, anon, authenticated;
grant execute on function public.hold_seats(uuid,uuid,text[]) to service_role;

-- Price a hold (used by checkout to show the total, and inside confirm).
create or replace function public.price_seat_hold(p_hold uuid, p_passengers jsonb, p_luggage_grams int)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare h public.seat_holds; t public.trips; f public.fare_rules; p jsonb; v_fare bigint := 0; v_payers int := 0;
  v_excess int; v_lug bigint := 0; v_class text;
begin
  select * into h from public.seat_holds where id = p_hold;
  if not found then raise exception 'Hold not found' using errcode='22023'; end if;
  select * into t from public.trips where id = h.trip_id;
  select seat_class into v_class from public.trip_seats where trip_id = t.id and label = h.seats[1];
  select * into f from public.fare_rules where route_id = t.route_id and operator_id = t.operator_id
    and seat_class = v_class and is_active;
  if not found then raise exception 'No fare is set for this trip' using errcode='22023'; end if;
  for p in select value from jsonb_array_elements(coalesce(p_passengers, '[]'::jsonb)) loop
    v_fare := v_fare + case p->>'type'
      when 'child' then round(f.adult_fare_minor * f.child_fare_bps / 10000.0)::bigint
      when 'infant' then f.infant_fare_minor
      else f.adult_fare_minor end;
    if coalesce(p->>'type', 'adult') <> 'infant' then v_payers := v_payers + 1; end if;
  end loop;
  v_excess := greatest(0, coalesce(p_luggage_grams, 0) - f.free_luggage_kg * 1000 * v_payers);
  v_lug := ceil(v_excess / 1000.0)::bigint * f.excess_luggage_per_kg_minor;
  return jsonb_build_object('fare_rule_id', f.id, 'currency', f.currency, 'fare_minor', v_fare, 'luggage_fee_minor', v_lug,
    'total_minor', v_fare + v_lug, 'free_luggage_kg', f.free_luggage_kg * v_payers, 'is_placeholder', f.is_placeholder,
    'commission_bps', f.commission_bps, 'cancellation_policy', f.cancellation_policy);
end $$;
revoke all on function public.price_seat_hold(uuid,jsonb,int) from public, anon, authenticated;
grant execute on function public.price_seat_hold(uuid,jsonb,int) to service_role;

-- Pay from the wallet and issue tickets, in one transaction. Idempotent on the key.
-- Returns { status, booking_id }: status is confirmed | already_confirmed |
-- insufficient_funds | hold_expired | not_bookable.
create or replace function public.confirm_transport_booking(
  p_hold uuid, p_user uuid, p_passengers jsonb, p_luggage_grams int, p_luggage_pieces int, p_idempotency_key text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare h public.seat_holds; t public.trips; r public.transport_routes; s public.transport_services;
  b public.transport_bookings; price jsonb; v_account uuid; v_balance bigint; v_id uuid; v_ref text;
  v_country text; p jsonb; i int := 0; v_fare bigint; f public.fare_rules;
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
  select * into s from public.transport_services where id = r.service_id;
  -- Re-check the gate at the moment of sale: nothing can be sold on an inactive service
  -- or with a driver, vehicle or operator that lost its approval since scheduling.
  if s.status <> 'active' or t.status not in ('scheduled','boarding') or t.departure_at <= now()
     or not public.vehicle_eligible(t.vehicle_id) or not public.driver_eligible(t.driver_id, t.mode) then
    return jsonb_build_object('status', 'not_bookable'); end if;
  price := public.price_seat_hold(p_hold, p_passengers, p_luggage_grams);
  if (price->>'is_placeholder')::boolean then return jsonb_build_object('status', 'not_bookable'); end if;
  select * into f from public.fare_rules where id = (price->>'fare_rule_id')::uuid;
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
      luggage_grams, luggage_pieces, luggage_fee_minor, total_minor, commission_bps, cancellation_policy, fare_rule_id)
    values (v_ref, p_user, t.id, p_hold, p_idempotency_key, price->>'currency', (price->>'fare_minor')::bigint,
      coalesce(p_luggage_grams, 0), coalesce(p_luggage_pieces, 0), (price->>'luggage_fee_minor')::bigint,
      (price->>'total_minor')::bigint, f.commission_bps, f.cancellation_policy, f.id)
    returning id into v_id;
  for p in select value from jsonb_array_elements(p_passengers) loop
    i := i + 1;
    if not (p->>'seat' = any (h.seats)) then raise exception 'Seat % is not in this hold', p->>'seat' using errcode='22023'; end if;
    v_fare := case p->>'type' when 'child' then round(f.adult_fare_minor * f.child_fare_bps / 10000.0)::bigint
      when 'infant' then f.infant_fare_minor else f.adult_fare_minor end;
    insert into public.tickets(reference, booking_id, trip_id, seat_label, passenger_type, passenger_name, passenger_phone,
        id_type, id_last4, emergency_contact_name, emergency_contact_phone, fare_minor)
      values (v_ref || '-' || i, v_id, t.id, p->>'seat', coalesce(p->>'type', 'adult'), trim(p->>'name'),
        nullif(p->>'phone', ''), nullif(p->>'idType', ''), nullif(p->>'idLast4', ''),
        trim(p->>'emergencyName'), p->>'emergencyPhone', v_fare);
  end loop;
  update public.trip_seats set state = 'sold', hold_id = null, hold_expires_at = null
    where trip_id = t.id and label = any (h.seats) and hold_id = p_hold;
  update public.seat_holds set status = 'converted' where id = p_hold;
  perform private.post_journal('transport:book:' || v_id, 'transport_fare', v_account,
    public.system_ledger_account('transport_fares_held', price->>'currency'), (price->>'total_minor')::bigint);
  perform private.transport_notify(p_user, 'booking:' || v_id || ':confirmed', 'booking_confirmed', 'Booking confirmed',
    'Your tickets for ' || t.reference || ' (' || v_ref || ') are ready. Show the QR code when boarding.',
    '/app/trips/' || v_id);
  return jsonb_build_object('status', 'confirmed', 'booking_id', v_id);
end $$;
revoke all on function public.confirm_transport_booking(uuid,uuid,jsonb,int,int,text) from public, anon, authenticated;
grant execute on function public.confirm_transport_booking(uuid,uuid,jsonb,int,int,text) to service_role;

-- Cancellation fee from a policy snapshot. Null = not refundable at this point.
create or replace function public.cancellation_fee_bps(p_policy jsonb, p_hours_left numeric)
returns int language sql immutable set search_path = '' as $$
  select (e->>'fee_bps')::int from jsonb_array_elements(p_policy) e
  where (e->>'min_hours')::numeric <= p_hours_left
  order by (e->>'min_hours')::numeric desc limit 1;
$$;

-- Refund part of a booking to the wallet, keeping a fee. Internal.
create or replace function private.refund_booking_amount(b public.transport_bookings, p_key text, p_refund bigint, p_fee bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_refund > 0 then
    perform private.post_journal('transport:refund:' || p_key, 'transport_refund',
      public.system_ledger_account('transport_fares_held', b.currency),
      private.wallet_ledger_account(b.user_id, null, b.currency, 'balance'), p_refund);
  end if;
  if p_fee > 0 then
    perform private.post_journal('transport:cxlfee:' || p_key, 'transport_cancellation_fee',
      public.system_ledger_account('transport_fares_held', b.currency),
      public.system_ledger_account('transport_cancellation_fees', b.currency), p_fee);
  end if;
  update public.transport_bookings set refunded_minor = refunded_minor + p_refund, fees_minor = fees_minor + p_fee
    where id = b.id;
end $$;
revoke all on function private.refund_booking_amount(public.transport_bookings,text,bigint,bigint) from public, anon, authenticated;

-- Cancel one ticket. Customers pay the policy fee; operator or JMS cancellations
-- (p_waive_fee) refund in full. The luggage fee is refunded with the last ticket.
create or replace function public.cancel_ticket(p_ticket uuid, p_actor uuid, p_reason text, p_waive_fee boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare tk public.tickets; b public.transport_bookings; t public.trips; v_bps int; v_fee bigint; v_lug_fee bigint;
  v_live int; v_hours numeric;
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
  v_hours := extract(epoch from (t.departure_at - now())) / 3600.0;
  v_bps := case when p_waive_fee then 0 else public.cancellation_fee_bps(b.cancellation_policy, v_hours) end;
  if v_bps is null then return jsonb_build_object('status', 'not_refundable'); end if;
  v_fee := round(tk.fare_minor * v_bps / 10000.0)::bigint;
  update public.tickets set status = 'cancelled', cancelled_at = now(), refund_minor = tk.fare_minor - v_fee, fee_minor = v_fee
    where id = tk.id;
  update public.trip_seats set state = 'available' where trip_id = tk.trip_id and label = tk.seat_label and state = 'sold';
  perform private.refund_booking_amount(b, tk.id::text, tk.fare_minor - v_fee, v_fee);
  select count(*) into v_live from public.tickets where booking_id = b.id and status <> 'cancelled';
  if v_live = 0 then
    v_lug_fee := round(b.luggage_fee_minor * v_bps / 10000.0)::bigint;
    select * into b from public.transport_bookings where id = b.id;
    perform private.refund_booking_amount(b, 'luggage:' || b.id, b.luggage_fee_minor - v_lug_fee, v_lug_fee);
    update public.transport_bookings set status = 'cancelled' where id = b.id;
  end if;
  perform private.transport_notify(b.user_id, 'ticket:' || tk.id || ':cancelled', 'ticket_cancelled', 'Ticket cancelled',
    'Ticket ' || tk.reference || ' is cancelled. ' || case when tk.fare_minor - v_fee > 0
      then 'The refund is back in your JMS wallet.' else 'No refund applies.' end,
    '/app/trips/' || b.id);
  return jsonb_build_object('status', 'cancelled', 'refund_minor', tk.fare_minor - v_fee, 'fee_minor', v_fee);
end $$;
revoke all on function public.cancel_ticket(uuid,uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.cancel_ticket(uuid,uuid,text,boolean) to service_role;

-- ---------------------------------------------------------------------------------
-- Trip status machine (mirrors src/lib/transport/trip-status.ts)
-- ---------------------------------------------------------------------------------
create or replace function public.trip_next_statuses(p_status text)
returns text[] language sql immutable set search_path = '' as $$
  select case p_status
    when 'scheduled' then array['boarding','cancelled','delayed']
    when 'boarding' then array['boarding_completed','cancelled','delayed']
    when 'boarding_completed' then array['departed','cancelled','delayed']
    when 'departed' then array['in_transit','arrived','delayed']
    when 'in_transit' then array['arrived','delayed']
    when 'arrived' then array['completed']
    else array[]::text[] end;
$$;

-- Who may move a trip: its driver, its operator's staff, or a manager of the mode.
create or replace function private.can_operate_trip(p_trip public.trips, p_actor uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.user_manages_mode(p_actor, p_trip.mode)
    or private.user_in_operator(p_actor, p_trip.operator_id)
    or exists (select 1 from public.transport_drivers d where d.id = p_trip.driver_id and d.user_id = p_actor);
$$;
revoke all on function private.can_operate_trip(public.trips, uuid) from public, anon, authenticated;

create or replace function public.record_trip_event(
  p_trip uuid, p_status text, p_actor uuid, p_source text, p_note text default null,
  p_delay_minutes int default null, p_lat double precision default null, p_lng double precision default null
) returns bigint language plpgsql security definer set search_path = '' as $$
declare t public.trips; v_event bigint; tk record; bk record; v_held bigint; v_comm bigint; v_net bigint; v_arr text;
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
    -- Every passenger already got a refund notice from cancel_ticket; add the reason.
    for bk in select distinct user_id, id from public.transport_bookings where trip_id = p_trip loop
      perform private.transport_notify(bk.user_id, 'trip:' || p_trip || ':cancelled', 'trip_cancelled', 'Trip cancelled',
        t.reference || ' has been cancelled: ' || trim(p_note) || '. Your fare is refunded in full to your JMS wallet.',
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
    for bk in select * from public.transport_bookings where trip_id = p_trip and status = 'confirmed' for update loop
      v_held := bk.total_minor - bk.refunded_minor - bk.fees_minor;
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
        insert into public.transport_earnings(booking_id, trip_id, operator_id, currency, gross_minor, commission_minor, net_minor)
          values (bk.id, p_trip, t.operator_id, bk.currency, v_held, v_comm, v_net) on conflict do nothing;
      end if;
      update public.transport_bookings set status = 'completed' where id = bk.id;
      if exists (select 1 from public.tickets where booking_id = bk.id and status = 'boarded') then
        perform private.transport_notify(bk.user_id, 'booking:' || bk.id || ':rate', 'rating_request', 'How was your trip?',
          'Rate ' || t.reference || ': driver, punctuality, safety, cleanliness and service. It takes a minute.',
          '/app/trips/' || bk.id || '#rate');
      end if;
    end loop;
  end if;
  return v_event;
end $$;
revoke all on function public.record_trip_event(uuid,text,uuid,text,text,int,double precision,double precision) from public, anon, authenticated;
grant execute on function public.record_trip_event(uuid,text,uuid,text,text,int,double precision,double precision) to service_role;

-- Boarding scan. Returns boarded | already_boarded | wrong_trip | cancelled | not_found.
create or replace function public.board_ticket(p_trip uuid, p_reference text, p_actor uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.trips; tk public.tickets;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into t from public.trips where id = p_trip;
  if not found or not private.can_operate_trip(t, p_actor) then raise exception 'Not allowed' using errcode='42501'; end if;
  if t.status not in ('scheduled','boarding','boarding_completed') then return jsonb_build_object('result', 'boarding_closed'); end if;
  select * into tk from public.tickets where reference = upper(trim(p_reference)) for update;
  if not found then return jsonb_build_object('result', 'not_found'); end if;
  if tk.trip_id <> p_trip then return jsonb_build_object('result', 'wrong_trip'); end if;
  if tk.status = 'cancelled' then return jsonb_build_object('result', 'cancelled'); end if;
  if tk.status = 'boarded' then
    return jsonb_build_object('result', 'already_boarded', 'seat', tk.seat_label, 'name', tk.passenger_name, 'at', tk.boarded_at); end if;
  update public.tickets set status = 'boarded', boarded_at = now(), boarded_by = p_actor where id = tk.id;
  return jsonb_build_object('result', 'boarded', 'seat', tk.seat_label, 'name', tk.passenger_name);
end $$;
revoke all on function public.board_ticket(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.board_ticket(uuid,text,uuid) to service_role;

-- Time- and position-based notices: departure in the next hour; arrival within 30
-- minutes by schedule or within 15 km of the destination by the latest GPS fix.
create or replace function public.transport_time_notices()
returns int language plpgsql security definer set search_path = '' as $$
declare t record; n int := 0;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  for t in select id, reference from public.trips
           where status in ('scheduled','boarding','boarding_completed')
             and departure_at + make_interval(mins => delay_minutes) between now() and now() + interval '60 minutes' loop
    perform private.notify_trip_passengers(t.id, 'trip:' || t.id || ':departure_soon', 'departure_soon', 'Departure soon',
      t.reference || ' leaves within the hour. Please be at the terminal for boarding.');
    n := n + 1;
  end loop;
  for t in select tr.id, tr.reference, tm.name from public.trips tr
           join public.transport_routes r on r.id = tr.route_id
           join public.terminals tm on tm.id = r.destination_terminal_id
           left join lateral (select lat, lng from public.trip_locations l where l.trip_id = tr.id
                              order by recorded_at desc limit 1) loc on true
           where tr.status in ('departed','in_transit')
             and (tr.arrival_at <= now() + interval '30 minutes'
               or (loc.lat is not null and tm.lat is not null and
                   6371 * 2 * asin(sqrt(power(sin(radians(tm.lat - loc.lat) / 2), 2)
                     + cos(radians(loc.lat)) * cos(radians(tm.lat)) * power(sin(radians(tm.lng - loc.lng) / 2), 2))) < 15)) loop
    perform private.notify_trip_passengers(t.id, 'trip:' || t.id || ':arriving', 'arrival_soon', 'Arriving soon',
      t.reference || ' is approaching ' || t.name || '.');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.transport_time_notices() from public, anon, authenticated;
grant execute on function public.transport_time_notices() to service_role;

-- ---------------------------------------------------------------------------------
-- Luggage collection (A9 rule 5): a link between a ticket booking and an ordinary
-- logistics shipment. Each has its own payment and records.
-- ---------------------------------------------------------------------------------
create table public.luggage_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.transport_bookings(id),
  user_id uuid not null references auth.users(id),
  draft_id uuid references public.booking_drafts(id) on delete set null,
  shipment_id uuid unique references public.shipments(id),
  pieces jsonb not null check (jsonb_typeof(pieces) = 'array' and jsonb_array_length(pieces) between 1 and 20),
  collection_address jsonb not null,
  destination_address jsonb not null,
  preferred_time text check (length(preferred_time) <= 60),
  status text not null default 'draft' check (status in ('draft','booked','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index luggage_requests_booking on public.luggage_requests(booking_id);
create trigger luggage_requests_updated_at before update on public.luggage_requests
  for each row execute function private.set_updated_at();

-- When the logistics booking is paid, the shipment is linked to the luggage request.
create or replace function private.link_luggage_shipment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_draft uuid;
begin
  if new.quote_id is null then return null; end if;
  select nullif(q.booking_data->>'draftId', '')::uuid into v_draft from public.quotes q where q.id = new.quote_id;
  if v_draft is not null then
    update public.luggage_requests set shipment_id = new.id, status = 'booked'
      where draft_id = v_draft and shipment_id is null;
  end if;
  return null;
exception when invalid_text_representation then return null;
end $$;
create trigger link_luggage_shipment after insert on public.shipments
  for each row execute function private.link_luggage_shipment();

-- ---------------------------------------------------------------------------------
-- Ratings, complaints and safety incidents (Phase 14)
-- ---------------------------------------------------------------------------------
create table public.trip_ratings (
  booking_id uuid primary key references public.transport_bookings(id),
  user_id uuid not null references auth.users(id),
  trip_id uuid not null references public.trips(id),
  driver_id uuid not null references public.transport_drivers(id),
  operator_id uuid not null references public.organizations(id),
  professionalism smallint not null check (professionalism between 1 and 5),
  punctuality smallint not null check (punctuality between 1 and 5),
  safety smallint not null check (safety between 1 and 5),
  cleanliness smallint not null check (cleanliness between 1 and 5),
  service smallint not null check (service between 1 and 5),
  overall smallint not null check (overall between 1 and 5),
  review text check (length(review) <= 2000),
  moderation text not null default 'pending' check (moderation in ('pending','published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index trip_ratings_driver on public.trip_ratings(driver_id, created_at desc);
create index trip_ratings_operator on public.trip_ratings(operator_id, created_at desc);
create trigger trip_ratings_updated_at before update on public.trip_ratings for each row execute function private.set_updated_at();

-- One rating per booking, for passengers who travelled, editable for 7 days.
create or replace function public.submit_trip_rating(p_booking uuid, p_user uuid, p_scores jsonb, p_review text)
returns text language plpgsql security definer set search_path = '' as $$
declare b public.transport_bookings; t public.trips; old public.trip_ratings; k text;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into b from public.transport_bookings where id = p_booking and user_id = p_user;
  if not found then raise exception 'Booking not found' using errcode='22023'; end if;
  select * into t from public.trips where id = b.trip_id;
  if t.status <> 'completed' or not exists (select 1 from public.tickets where booking_id = b.id and status = 'boarded') then
    return 'not_travelled'; end if;
  foreach k in array array['professionalism','punctuality','safety','cleanliness','service','overall'] loop
    if coalesce((p_scores->>k)::int, 0) not between 1 and 5 then raise exception 'Rate every item from 1 to 5' using errcode='22023'; end if;
  end loop;
  select * into old from public.trip_ratings where booking_id = p_booking;
  if found and old.created_at < now() - interval '7 days' then return 'locked'; end if;
  insert into public.trip_ratings(booking_id, user_id, trip_id, driver_id, operator_id, professionalism, punctuality, safety,
      cleanliness, service, overall, review)
    values (b.id, p_user, t.id, t.driver_id, t.operator_id, (p_scores->>'professionalism')::int, (p_scores->>'punctuality')::int,
      (p_scores->>'safety')::int, (p_scores->>'cleanliness')::int, (p_scores->>'service')::int, (p_scores->>'overall')::int,
      nullif(trim(coalesce(p_review, '')), ''))
    on conflict (booking_id) do update set professionalism = excluded.professionalism, punctuality = excluded.punctuality,
      safety = excluded.safety, cleanliness = excluded.cleanliness, service = excluded.service, overall = excluded.overall,
      review = excluded.review, moderation = 'pending';
  return case when old.booking_id is null then 'created' else 'updated' end;
end $$;
revoke all on function public.submit_trip_rating(uuid,uuid,jsonb,text) from public, anon, authenticated;
grant execute on function public.submit_trip_rating(uuid,uuid,jsonb,text) to service_role;

create sequence public.transport_case_seq;
create table public.transport_cases (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('TC-' || lpad(nextval('public.transport_case_seq')::text, 6, '0')),
  kind text not null check (kind in ('complaint','safety_incident')),
  category text not null check (category in ('driver_conduct','punctuality','vehicle_condition','overcharging','lost_item',
    'harassment','accident','reckless_driving','medical','security','other')),
  severity text not null default 'normal' check (severity in ('normal','high','urgent')),
  user_id uuid not null references auth.users(id),
  booking_id uuid references public.transport_bookings(id),
  trip_id uuid references public.trips(id),
  driver_id uuid references public.transport_drivers(id),
  operator_id uuid references public.organizations(id),
  mode text check (mode in ('road','sea','air')),
  description text not null check (length(description) between 10 and 4000),
  occurred_at timestamptz,
  status text not null default 'open' check (status in ('open','assigned','investigating','awaiting_response','resolved','closed')),
  assigned_to uuid references auth.users(id),
  outcome text check (outcome in ('no_action','warning','retraining','suspension','refund','referred_to_authorities')),
  outcome_note text check (length(outcome_note) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index transport_cases_open on public.transport_cases(severity, created_at) where status not in ('resolved','closed');
create index transport_cases_driver on public.transport_cases(driver_id, created_at desc);
create trigger transport_cases_updated_at before update on public.transport_cases for each row execute function private.set_updated_at();

create table public.transport_case_events (
  id bigint generated always as identity primary key,
  case_id uuid not null references public.transport_cases(id),
  kind text not null check (kind in ('note','status','operator_response','customer_message','evidence')),
  body text check (length(body) <= 4000),
  status text,
  storage_path text,
  visible_to_customer boolean not null default false,
  actor_id uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index transport_case_events_case on public.transport_case_events(case_id, id);
create trigger transport_case_events_append_only before update or delete on public.transport_case_events
  for each row execute function private.reject_mutation();

-- Investigation workflow. Suspension takes the driver off future trips at once
-- (driver_eligible() fails) and every future trip they drive needs reassigning.
create or replace function public.advance_transport_case(
  p_case uuid, p_status text, p_actor uuid, p_note text, p_outcome text default null, p_assignee uuid default null
) returns void language plpgsql security definer set search_path = '' as $$
declare c public.transport_cases; v_allowed text[];
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into c from public.transport_cases where id = p_case for update;
  if not found then raise exception 'Case not found' using errcode='22023'; end if;
  if not private.user_has_any_role(p_actor, array['super_admin','transport_manager','road_transport_manager',
      'sea_transport_manager','air_transport_manager','support_agent']::public.app_role[]) then
    raise exception 'Not allowed' using errcode='42501'; end if;
  v_allowed := case c.status
    when 'open' then array['assigned','investigating','closed']
    when 'assigned' then array['investigating','awaiting_response','resolved']
    when 'investigating' then array['awaiting_response','resolved']
    when 'awaiting_response' then array['investigating','resolved']
    when 'resolved' then array['closed','investigating']
    else array[]::text[] end;
  if not (p_status = any (v_allowed)) then
    raise exception 'A % case cannot move to %', replace(c.status, '_', ' '), replace(p_status, '_', ' ') using errcode='22023'; end if;
  if p_status = 'resolved' and p_outcome is null then raise exception 'Choose an outcome' using errcode='22023'; end if;
  if p_status = 'assigned' and p_assignee is null then raise exception 'Choose who investigates' using errcode='22023'; end if;
  if p_status = 'resolved' and p_outcome = 'suspension' and c.driver_id is not null then
    if not private.user_has_any_role(p_actor, array['super_admin','transport_manager','road_transport_manager',
        'sea_transport_manager','air_transport_manager']::public.app_role[]) then
      raise exception 'Only a transport manager can suspend a driver' using errcode='42501'; end if;
    update public.transport_drivers set status = 'suspended', review_note = 'Suspended after case ' || c.reference,
      reviewed_by = p_actor, reviewed_at = now() where id = c.driver_id;
  end if;
  update public.transport_cases set status = p_status,
    assigned_to = coalesce(p_assignee, assigned_to),
    outcome = case when p_status = 'resolved' then p_outcome else outcome end,
    outcome_note = case when p_status = 'resolved' then nullif(trim(coalesce(p_note, '')), '') else outcome_note end
  where id = p_case;
  insert into public.transport_case_events(case_id, kind, status, body, actor_id, visible_to_customer)
    values (p_case, 'status', p_status, nullif(trim(coalesce(p_note, '')), ''), p_actor, p_status in ('resolved','closed'));
  if p_status in ('resolved','closed') then
    perform private.transport_notify(c.user_id, 'case:' || c.id || ':' || p_status, 'case_update',
      'Case ' || c.reference || ' ' || p_status,
      coalesce(nullif(trim(coalesce(p_note, '')), ''), 'Our team has finished reviewing your report.'),
      '/app/trips/cases/' || c.id);
  end if;
end $$;
revoke all on function public.advance_transport_case(uuid,text,uuid,text,text,uuid) from public, anon, authenticated;
grant execute on function public.advance_transport_case(uuid,text,uuid,text,text,uuid) to service_role;

-- ---------------------------------------------------------------------------------
-- Earnings and operator settlements (Phase 15)
-- ---------------------------------------------------------------------------------
create table public.operator_settlements (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  operator_id uuid not null references public.organizations(id),
  currency text not null check (currency in ('NGN','GHS')),
  period_end timestamptz not null,
  trips int not null,
  gross_minor bigint not null,
  commission_minor bigint not null,
  net_minor bigint not null check (net_minor >= 0),
  status text not null default 'draft' check (status in ('draft','approved','paid','void')),
  created_by uuid not null references auth.users(id),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  paid_reference text check (length(paid_reference) <= 120),
  paid_by uuid references auth.users(id),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index operator_settlements_operator on public.operator_settlements(operator_id, created_at desc);

create table public.transport_earnings (
  booking_id uuid primary key references public.transport_bookings(id),
  trip_id uuid not null references public.trips(id),
  operator_id uuid not null references public.organizations(id),
  currency text not null,
  gross_minor bigint not null,
  commission_minor bigint not null,
  net_minor bigint not null,
  settlement_id uuid references public.operator_settlements(id),
  created_at timestamptz not null default now()
);
create index transport_earnings_unsettled on public.transport_earnings(operator_id, currency) where settlement_id is null;

create sequence public.operator_settlement_seq;
create or replace function public.create_operator_settlement(p_operator uuid, p_currency text, p_actor uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_net bigint;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  if not private.user_has_any_role(p_actor, array['super_admin','finance_officer']::public.app_role[]) then
    raise exception 'Not allowed' using errcode='42501'; end if;
  perform 1 from public.transport_earnings where operator_id = p_operator and currency = p_currency and settlement_id is null for update;
  select coalesce(sum(net_minor), 0) into v_net from public.transport_earnings
    where operator_id = p_operator and currency = p_currency and settlement_id is null;
  if v_net <= 0 then return null; end if;
  insert into public.operator_settlements(reference, operator_id, currency, period_end, trips, gross_minor, commission_minor, net_minor, created_by)
    select 'OS-' || lpad(nextval('public.operator_settlement_seq')::text, 6, '0'), p_operator, p_currency, now(),
      count(distinct trip_id), sum(gross_minor), sum(commission_minor), sum(net_minor), p_actor
    from public.transport_earnings where operator_id = p_operator and currency = p_currency and settlement_id is null
    returning id into v_id;
  update public.transport_earnings set settlement_id = v_id
    where operator_id = p_operator and currency = p_currency and settlement_id is null;
  return v_id;
end $$;
revoke all on function public.create_operator_settlement(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.create_operator_settlement(uuid,text,uuid) to service_role;

-- Approval moves the net from the operator's payable account to payouts clearing;
-- paying records the bank transfer reference. A different person must approve.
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
    if s.created_by = p_actor then raise exception 'Another finance officer must approve this statement' using errcode='42501'; end if;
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
revoke all on function public.advance_operator_settlement(uuid,text,uuid,text) from public, anon, authenticated;
grant execute on function public.advance_operator_settlement(uuid,text,uuid,text) to service_role;

-- Departmental revenue (Phase 15): JMS revenue per department, from the ledger.
create or replace function public.department_revenue(p_from timestamptz, p_to timestamptz)
returns table(department text, line text, currency text, amount_minor bigint)
language sql stable security definer set search_path = '' as $$
  select 'transport', case a.code like 'transport_commission_%' when true then 'commission' else 'cancellation_fees' end,
    a.currency, coalesce(sum(e.amount_minor), 0)::bigint
  from public.ledger_accounts a join public.ledger_entries e on e.account_id = a.id
  where a.wallet_id is null and (a.code like 'transport_commission_%' or a.code like 'transport_cancellation_fees_%')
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
-- Row Level Security. Server actions use the service role after their own checks;
-- these policies cover direct reads (and Realtime on trips and seats).
-- ---------------------------------------------------------------------------------
alter table public.transport_operators enable row level security;
alter table public.transport_drivers enable row level security;
alter table public.transport_services enable row level security;
alter table public.transport_compliance_items enable row level security;
alter table public.terminals enable row level security;
alter table public.seat_layouts enable row level security;
alter table public.vehicles enable row level security;
alter table public.transport_required_documents enable row level security;
alter table public.transport_documents enable row level security;
alter table public.transport_routes enable row level security;
alter table public.fare_rules enable row level security;
alter table public.trips enable row level security;
alter table public.trip_seats enable row level security;
alter table public.seat_holds enable row level security;
alter table public.transport_bookings enable row level security;
alter table public.tickets enable row level security;
alter table public.trip_events enable row level security;
alter table public.trip_locations enable row level security;
alter table public.transport_notices enable row level security;
alter table public.luggage_requests enable row level security;
alter table public.trip_ratings enable row level security;
alter table public.transport_cases enable row level security;
alter table public.transport_case_events enable row level security;
alter table public.operator_settlements enable row level security;
alter table public.transport_earnings enable row level security;

revoke all on public.transport_operators, public.transport_drivers, public.transport_services, public.transport_compliance_items,
  public.terminals, public.seat_layouts, public.vehicles, public.transport_required_documents, public.transport_documents,
  public.transport_routes, public.fare_rules, public.trips, public.trip_seats, public.seat_holds, public.transport_bookings,
  public.tickets, public.trip_events, public.trip_locations, public.transport_notices, public.luggage_requests,
  public.trip_ratings, public.transport_cases, public.transport_case_events, public.operator_settlements,
  public.transport_earnings from anon, authenticated;

-- Helpers that read across tables without re-entering their policies (a trips policy
-- reading bookings whose policy reads trips would recurse).
create or replace function private.booked_trip(p_trip uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.transport_bookings where trip_id = p_trip and user_id = auth.uid());
$$;
create or replace function private.works_trip(p_trip uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.trips t where t.id = p_trip and (private.is_org_member(t.operator_id)
    or exists (select 1 from public.transport_drivers d where d.id = t.driver_id and d.user_id = auth.uid())));
$$;
create or replace function private.owns_booking(p_booking uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.transport_bookings where id = p_booking and user_id = auth.uid());
$$;

-- Public timetable data.
grant select on public.transport_services, public.terminals, public.seat_layouts, public.transport_routes,
  public.transport_required_documents to anon, authenticated;
create policy "anyone reads services" on public.transport_services for select to anon, authenticated using (true);
create policy "anyone reads active terminals" on public.terminals for select to anon, authenticated using (is_active or private.is_staff());
create policy "anyone reads layouts" on public.seat_layouts for select to anon, authenticated using (true);
create policy "anyone reads active routes" on public.transport_routes for select to anon, authenticated using (is_active or private.is_staff());
create policy "anyone reads document requirements" on public.transport_required_documents for select to anon, authenticated using (true);

grant select on public.fare_rules, public.trips, public.trip_seats, public.trip_events to anon, authenticated;
create policy "fares of active rules" on public.fare_rules for select to anon, authenticated
  using ((is_active and not is_placeholder) or private.is_transport_staff() or private.is_org_member(operator_id));
create policy "bookable or own trips" on public.trips for select to anon, authenticated
  using (
    (status in ('scheduled','boarding') and departure_at > now()
      and exists (select 1 from public.transport_routes r join public.transport_services s on s.id = r.service_id
                  where r.id = route_id and s.status = 'active'))
    or private.is_transport_staff() or private.works_trip(trips.id) or private.booked_trip(trips.id)
  );
create policy "seats of visible trips" on public.trip_seats for select to anon, authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id));
create policy "events of visible trips" on public.trip_events for select to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id));

grant select on public.transport_compliance_items, public.transport_operators, public.transport_drivers, public.vehicles,
  public.transport_documents, public.seat_holds, public.transport_bookings, public.tickets, public.trip_locations,
  public.luggage_requests, public.trip_ratings, public.transport_cases, public.transport_case_events,
  public.operator_settlements, public.transport_earnings to authenticated;
create policy "staff read checklist" on public.transport_compliance_items for select to authenticated using (private.is_transport_staff());
create policy "own operator or staff" on public.transport_operators for select to authenticated
  using (private.is_org_member(organization_id) or private.is_transport_staff() or private.can_review_partners());
create policy "own driver profile, operator or staff" on public.transport_drivers for select to authenticated
  using (user_id = auth.uid() or private.is_org_member(operator_id) or private.is_transport_staff());
create policy "operator or staff vehicles" on public.vehicles for select to authenticated
  using (private.is_org_member(operator_id) or private.is_transport_staff());
create policy "uploader, owner or staff documents" on public.transport_documents for select to authenticated
  using (uploaded_by = auth.uid() or private.is_transport_staff()
    or (subject_type = 'operator' and private.is_org_member(subject_id))
    or (subject_type = 'vehicle' and exists (select 1 from public.vehicles v where v.id = subject_id and private.is_org_member(v.operator_id)))
    or (subject_type = 'driver' and exists (select 1 from public.transport_drivers d where d.id = subject_id
          and (d.user_id = auth.uid() or private.is_org_member(d.operator_id)))));
create policy "own holds" on public.seat_holds for select to authenticated using (user_id = auth.uid());
create policy "own, operator or staff bookings" on public.transport_bookings for select to authenticated
  using (user_id = auth.uid() or private.is_transport_staff() or private.works_trip(trip_id));
-- The passenger manifest (names, ID digits, emergency contacts): booker, driver, operator, transport staff only.
create policy "manifest readers" on public.tickets for select to authenticated
  using (private.owns_booking(booking_id) or private.is_transport_staff() or private.works_trip(trip_id));
create policy "locations of own trips" on public.trip_locations for select to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id));
create policy "own luggage" on public.luggage_requests for select to authenticated using (user_id = auth.uid() or private.is_staff());
create policy "own, published, operator or staff ratings" on public.trip_ratings for select to authenticated
  using (user_id = auth.uid() or moderation = 'published' or private.is_transport_staff() or private.is_org_member(operator_id));
create policy "own, operator or staff cases" on public.transport_cases for select to authenticated
  using (user_id = auth.uid() or private.is_transport_staff() or private.is_org_member(operator_id));
create policy "case events for parties" on public.transport_case_events for select to authenticated
  using (private.is_transport_staff() or exists (select 1 from public.transport_cases c where c.id = case_id
    and ((c.user_id = auth.uid() and visible_to_customer) or (private.is_org_member(c.operator_id) and kind <> 'note'))));
create policy "operator or finance settlements" on public.operator_settlements for select to authenticated
  using (private.is_org_member(operator_id) or private.is_transport_staff());
create policy "operator or finance earnings" on public.transport_earnings for select to authenticated
  using (private.is_org_member(operator_id) or private.is_transport_staff());
