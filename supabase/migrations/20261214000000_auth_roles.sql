-- Phase 2: identities, roles, approvals, security audit and Row Level Security.
--
-- Source of truth for authorisation is the database (user_roles, applications,
-- organizations). A trigger mirrors roles and approval states into
-- auth.users.raw_app_meta_data so the middleware can route users without a query;
-- app_metadata can only be written by the service role, never by the user.
-- RLS policies never trust JWT claims for roles: they read the tables through the
-- security definer helpers in the `private` schema.

-- PostgREST exposes only `public`; policies need USAGE on `private` to call helpers.
grant usage on schema private to anon, authenticated, service_role;

create type public.approval_status as enum ('draft', 'submitted', 'approved', 'rejected', 'suspended');
create type public.account_type as enum ('personal', 'business');
create type public.vehicle_type as enum ('motorcycle', 'tricycle', 'van');
create type public.org_kind as enum ('merchant', 'partner');

-- ----------------------------------------------------------------------------------
-- Profiles
-- ----------------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (length(full_name) <= 120),
  -- E.164. Set at signup (unverified); phone_verified_at is set from auth.users.
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  phone_verified_at timestamptz,
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  city text check (length(city) <= 120),
  account_type public.account_type not null default 'personal',
  terms_accepted_at timestamptz,
  onboarded_at timestamptz,
  -- { "<event group>": { "in_app": bool, "push": bool, "sms": bool, "email": bool } }
  notification_prefs jsonb not null default '{}'::jsonb check (jsonb_typeof(notification_prefs) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  label text not null default 'Home' check (length(label) between 1 and 40),
  contact_name text not null check (length(contact_name) between 1 and 120),
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  line1 text not null check (length(line1) between 3 and 200),
  line2 text check (length(line2) <= 200),
  city text not null check (length(city) between 1 and 120),
  region text check (length(region) <= 120),
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  postal_code text check (length(postal_code) <= 20),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index addresses_one_default on public.addresses (user_id) where is_default;

-- ----------------------------------------------------------------------------------
-- Roles
-- ----------------------------------------------------------------------------------

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.app_role not null,
  -- Staff scope (A7): country and/or office. Null = unscoped.
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  office_id text,
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique nulls not distinct (user_id, role, country_code, office_id)
);
create index user_roles_user on public.user_roles (user_id);

-- ----------------------------------------------------------------------------------
-- Organizations: merchants (business accounts) and partner companies
-- ----------------------------------------------------------------------------------

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  kind public.org_kind not null,
  name text not null check (length(name) between 2 and 160),
  business_type text check (length(business_type) <= 80),
  registration_number text check (length(registration_number) <= 60),
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  address text check (length(address) <= 300),
  status public.approval_status not null default 'draft',
  submitted_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (length(review_note) <= 2000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.app_role not null check (role in ('merchant_owner', 'merchant_staff', 'partner_admin', 'partner_staff')),
  -- merchant_staff permissions (A7): create_shipments, view_billing, manage_team, manage_api
  permissions text[] not null default '{}',
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index organization_members_user on public.organization_members (user_id);

-- ----------------------------------------------------------------------------------
-- Partner applications (A5 rule 9: nobody works until JMS staff approve)
-- ----------------------------------------------------------------------------------

create table public.rider_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  status public.approval_status not null default 'draft',
  current_step text not null default 'personal' check (length(current_step) <= 40),
  -- { date_of_birth, home_address, emergency_contact_name, emergency_contact_phone }
  personal jsonb not null default '{}'::jsonb check (jsonb_typeof(personal) = 'object'),
  vehicle_type public.vehicle_type,
  vehicle_registration text check (length(vehicle_registration) <= 40),
  plate_number text check (length(plate_number) <= 20),
  service_city_id text check (length(service_city_id) <= 60),
  -- Payout account: written only by the server after Paystack resolve-account.
  payout_bank_code text,
  payout_bank_name text,
  payout_account_number text check (payout_account_number ~ '^[0-9]{10}$'),
  payout_account_name text,
  payout_verified_at timestamptz,
  consent_at timestamptz,
  submitted_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (length(review_note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.partner_applications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations (id) on delete cascade,
  submitted_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status public.approval_status not null default 'draft',
  current_step text not null default 'company' check (length(current_step) <= 40),
  -- { operating_licence_number, year_established, website }
  company jsonb not null default '{}'::jsonb check (jsonb_typeof(company) = 'object'),
  service_areas text[] not null default '{}',
  -- [{ origin_city, destination_city, modes: [...] }]
  routes jsonb not null default '[]'::jsonb check (jsonb_typeof(routes) = 'array'),
  -- { motorcycles, vans, trucks, other, notes }
  fleet jsonb not null default '{}'::jsonb check (jsonb_typeof(fleet) = 'object'),
  -- { name, role, email, phone }
  contact jsonb not null default '{}'::jsonb check (jsonb_typeof(contact) = 'object'),
  payout_bank_code text,
  payout_bank_name text,
  payout_account_number text check (payout_account_number ~ '^[0-9]{10}$'),
  payout_account_name text,
  payout_verified_at timestamptz,
  consent_at timestamptz,
  submitted_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (length(review_note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Uploaded KYC / KYB files (bytes live in the private `kyc` storage bucket).
create table public.verification_documents (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete cascade,
  kind text not null check (
    kind in (
      'cac_certificate', 'director_id', 'proof_of_address',
      'id_card', 'drivers_licence', 'vehicle_registration', 'selfie',
      'operating_licence', 'insurance_certificate'
    )
  ),
  -- `<owner_user_id>/<uuid>.<ext>` inside the `kyc` bucket.
  storage_path text not null unique,
  content_type text not null check (content_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes int not null check (size_bytes between 1 and 10485760),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  check (split_part(storage_path, '/', 1) = owner_user_id::text)
);
create index verification_documents_owner on public.verification_documents (owner_user_id);
create index verification_documents_org on public.verification_documents (organization_id);

-- ----------------------------------------------------------------------------------
-- Staff invites (A7 / Phase 2 rule 7: no public staff signup)
-- ----------------------------------------------------------------------------------

create table public.staff_invites (
  id uuid primary key default gen_random_uuid(),
  email extensions.citext not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  roles public.app_role[] not null check (
    cardinality(roles) > 0
    and roles <@ array['super_admin', 'country_admin', 'office_manager', 'operations_manager',
      'finance_officer', 'support_agent', 'partner_manager']::public.app_role[]
  ),
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  office_id text,
  invited_by uuid not null references auth.users (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index staff_invites_open on public.staff_invites (email) where accepted_at is null and revoked_at is null;

-- ----------------------------------------------------------------------------------
-- Security and audit (append-only, A5 rule 11)
-- ----------------------------------------------------------------------------------

create table public.auth_events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  email extensions.citext,
  event text not null check (
    event in (
      'sign_in', 'sign_in_failed', 'locked_out', 'sign_out', 'sign_out_others',
      'otp_sent', 'otp_verified', 'otp_failed', 'password_reset_requested', 'password_changed',
      'mfa_enrolled', 'mfa_verified', 'mfa_failed', 'mfa_removed', 'signed_up'
    )
  ),
  ip inet,
  user_agent text check (length(user_agent) <= 512),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index auth_events_user on public.auth_events (user_id, created_at desc);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  actor_roles public.app_role[] not null default '{}',
  action text not null check (length(action) between 1 and 80),
  entity_type text not null check (length(entity_type) between 1 and 60),
  entity_id text,
  before jsonb,
  after jsonb,
  ip inet,
  user_agent text check (length(user_agent) <= 512),
  created_at timestamptz not null default now()
);
create index audit_log_entity on public.audit_log (entity_type, entity_id, created_at desc);
create index audit_log_actor on public.audit_log (actor_id, created_at desc);

-- Fixed-window counters for rate limits and lockouts (server only).
create table public.rate_limit_buckets (
  key text not null check (length(key) <= 200),
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (key, window_start)
);

-- ----------------------------------------------------------------------------------
-- Shipment core (Phase 3 adds pricing, parcels, payment and tracking columns). Created
-- now so the ownership and assignment rules can be enforced and tested from day one.
-- ----------------------------------------------------------------------------------

create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  tracking_id text not null unique check (tracking_id ~ '^JMS-[A-Z]{2}-[A-Z]{2}-[0-9]{6}$'),
  sender_user_id uuid not null references auth.users (id) on delete restrict,
  organization_id uuid references public.organizations (id) on delete restrict,
  receiver_user_id uuid references auth.users (id) on delete set null,
  receiver_phone text check (receiver_phone ~ '^\+[1-9][0-9]{7,14}$'),
  origin_city_id text not null,
  destination_city_id text not null,
  status text not null default 'booked',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index shipments_sender on public.shipments (sender_user_id);
create index shipments_org on public.shipments (organization_id);
create index shipments_receiver on public.shipments (receiver_user_id);

create table public.delivery_jobs (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id) on delete cascade,
  kind text not null check (kind in ('pickup', 'delivery', 'line_haul')),
  rider_id uuid references auth.users (id) on delete set null,
  partner_org_id uuid references public.organizations (id) on delete set null,
  status text not null default 'open' check (status in ('open', 'assigned', 'in_progress', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index delivery_jobs_rider on public.delivery_jobs (rider_id);
create index delivery_jobs_partner on public.delivery_jobs (partner_org_id);
create index delivery_jobs_shipment on public.delivery_jobs (shipment_id);

-- ----------------------------------------------------------------------------------
-- Helpers for policies (security definer: they read tables the caller may not see)
-- ----------------------------------------------------------------------------------

create or replace function private.has_role(r public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = r);
$$;

create or replace function private.has_any_role(rs public.app_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = any (rs));
$$;

create or replace function private.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_any_role(array['super_admin', 'country_admin', 'office_manager', 'operations_manager',
    'finance_officer', 'support_agent', 'partner_manager']::public.app_role[]);
$$;

-- Staff who review partners and see every shipment in Phase 2. Country scoping of
-- these reads is tightened when shipments gain a country column in Phase 3.
create or replace function private.can_review_partners()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_any_role(array['super_admin', 'country_admin', 'partner_manager']::public.app_role[]);
$$;

create or replace function private.is_approved_rider()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_role('rider')
    and exists (select 1 from public.rider_applications where user_id = auth.uid() and status = 'approved');
$$;

create or replace function private.is_org_member(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organization_members where organization_id = org and user_id = auth.uid());
$$;

create or replace function private.is_org_admin(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = org and user_id = auth.uid() and role in ('merchant_owner', 'partner_admin')
  );
$$;

create or replace function private.is_approved_partner_member(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m
    join public.organizations o on o.id = m.organization_id
    where m.organization_id = org and m.user_id = auth.uid() and o.kind = 'partner' and o.status = 'approved'
  );
$$;

-- ----------------------------------------------------------------------------------
-- Claims mirror: app_metadata.roles and app_metadata.approvals
-- ----------------------------------------------------------------------------------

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
                where m.user_id = uid and o.kind = 'partner' order by o.created_at limit 1)
  )) into v_approvals;
  update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object('roles', v_roles, 'approvals', v_approvals)
    where id = uid;
end;
$$;
revoke all on function private.sync_user_claims(uuid) from public, anon, authenticated;

create or replace function private.on_user_roles_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.sync_user_claims(coalesce(new.user_id, old.user_id));
  if tg_op = 'UPDATE' and new.user_id is distinct from old.user_id then
    perform private.sync_user_claims(old.user_id);
  end if;
  return null;
end;
$$;

create or replace function private.on_rider_application_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Approval grants the rider role; rejection or suspension keeps it out of reach.
  if tg_op <> 'DELETE' and new.status = 'approved' then
    insert into public.user_roles (user_id, role, granted_by)
      values (new.user_id, 'rider', new.reviewed_by)
      on conflict do nothing;
  end if;
  perform private.sync_user_claims(coalesce(new.user_id, old.user_id));
  return null;
end;
$$;

create or replace function private.on_organization_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare m record;
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    -- An approved partner company's members get their partner roles.
    if new.kind = 'partner' and new.status = 'approved' then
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

create or replace function private.on_org_member_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.sync_user_claims(coalesce(new.user_id, old.user_id));
  return null;
end;
$$;

create trigger sync_claims after insert or update or delete on public.user_roles
  for each row execute function private.on_user_roles_change();
create trigger sync_claims after insert or update or delete on public.rider_applications
  for each row execute function private.on_rider_application_change();
create trigger sync_claims after update on public.organizations
  for each row execute function private.on_organization_change();
create trigger sync_claims after insert or update or delete on public.organization_members
  for each row execute function private.on_org_member_change();

-- ----------------------------------------------------------------------------------
-- New users: profile, default role, business organization, staff invite roles
-- ----------------------------------------------------------------------------------

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_type public.account_type :=
    case when meta ->> 'account_type' = 'business' then 'business'::public.account_type else 'personal'::public.account_type end;
  v_phone text := case when meta ->> 'phone' ~ '^\+[1-9][0-9]{7,14}$' then meta ->> 'phone' end;
  v_country text := case when meta ->> 'country_code' ~ '^[A-Z]{2}$' then meta ->> 'country_code' end;
  v_invite public.staff_invites;
  v_org uuid;
  r public.app_role;
begin
  insert into public.profiles (id, full_name, phone, country_code, city, account_type, terms_accepted_at)
  values (
    new.id,
    left(coalesce(meta ->> 'full_name', ''), 120),
    v_phone,
    v_country,
    left(meta ->> 'city', 120),
    v_type,
    case when (meta ->> 'terms_accepted')::boolean is true then now() end
  );

  -- Staff are created only from an open invite (service role); they get no customer role.
  select * into v_invite from public.staff_invites
    where email = new.email::extensions.citext and accepted_at is null and revoked_at is null and expires_at > now()
    order by created_at desc limit 1;
  if found then
    foreach r in array v_invite.roles loop
      insert into public.user_roles (user_id, role, country_code, office_id, granted_by)
        values (new.id, r, v_invite.country_code, v_invite.office_id, v_invite.invited_by)
        on conflict do nothing;
    end loop;
    update public.staff_invites set user_id = new.id where id = v_invite.id;
    return new;
  end if;

  if v_type = 'business' and length(coalesce(meta ->> 'business_name', '')) >= 2 then
    -- Business details are user-supplied: the organization always starts as a draft
    -- and gets nothing until JMS approves its KYB documents.
    insert into public.organizations (kind, name, business_type, registration_number, country_code, address, created_by)
      values (
        'merchant',
        left(meta ->> 'business_name', 160),
        left(meta ->> 'business_type', 80),
        left(meta ->> 'registration_number', 60),
        coalesce(v_country, 'NG'),
        left(meta ->> 'business_address', 300),
        new.id
      )
      returning id into v_org;
    insert into public.organization_members (organization_id, user_id, role) values (v_org, new.id, 'merchant_owner');
    insert into public.user_roles (user_id, role) values (new.id, 'merchant_owner');
  else
    insert into public.user_roles (user_id, role) values (new.id, 'customer');
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Verified phone numbers flow from Supabase Auth into the profile.
create or replace function private.handle_user_phone_confirmed()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.phone_confirmed_at is not null and new.phone_confirmed_at is distinct from old.phone_confirmed_at then
    update public.profiles
      set phone = '+' || ltrim(new.phone, '+'), phone_verified_at = new.phone_confirmed_at
      where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_phone_confirmed after update of phone_confirmed_at on auth.users
  for each row execute function private.handle_user_phone_confirmed();

-- ----------------------------------------------------------------------------------
-- Application workflow functions (callable by the signed-in applicant)
-- ----------------------------------------------------------------------------------

-- Starts a courier / freight company application: the company (draft), the caller as
-- its partner_admin member, and an empty application. Partner roles are granted only
-- when JMS approves the company. One open partner company per user.
create or replace function public.start_partner_application(
  p_name text, p_country_code text, p_registration_number text, p_address text, p_business_type text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  select m.organization_id into v_org from public.organization_members m
    join public.organizations o on o.id = m.organization_id
    where m.user_id = auth.uid() and o.kind = 'partner' limit 1;
  if found then return v_org; end if;
  insert into public.organizations (kind, name, business_type, registration_number, country_code, address, created_by)
    values ('partner', p_name, p_business_type, p_registration_number, p_country_code, p_address, auth.uid())
    returning id into v_org;
  insert into public.organization_members (organization_id, user_id, role) values (v_org, auth.uid(), 'partner_admin');
  insert into public.partner_applications (organization_id, submitted_by) values (v_org, auth.uid());
  return v_org;
end;
$$;

-- Submits the caller's rider application once every required part is present.
create or replace function public.submit_rider_application()
returns public.approval_status language plpgsql security definer set search_path = '' as $$
declare
  a public.rider_applications;
  missing text[] := '{}';
begin
  select * into a from public.rider_applications where user_id = auth.uid() for update;
  if not found then raise exception 'No application to submit' using errcode = 'P0002'; end if;
  if a.status not in ('draft', 'rejected') then
    raise exception 'This application has already been submitted' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and phone_verified_at is not null) then
    missing := array_append(missing, 'phone'::text);
  end if;
  if a.vehicle_type is null or coalesce(a.plate_number, '') = '' then missing := array_append(missing, 'vehicle'::text); end if;
  if a.vehicle_type in ('motorcycle', 'tricycle', 'van') and coalesce(a.vehicle_registration, '') = '' then
    missing := array_append(missing, 'vehicle_registration'::text);
  end if;
  if coalesce(a.service_city_id, '') = '' then missing := array_append(missing, 'service_city'::text); end if;
  if a.payout_verified_at is null then missing := array_append(missing, 'bank'::text); end if;
  if a.consent_at is null then missing := array_append(missing, 'consent'::text); end if;
  if not exists (select 1 from public.verification_documents where owner_user_id = auth.uid() and kind = 'id_card') then
    missing := array_append(missing, 'id_card'::text);
  end if;
  if not exists (select 1 from public.verification_documents where owner_user_id = auth.uid() and kind = 'drivers_licence') then
    missing := array_append(missing, 'drivers_licence'::text);
  end if;
  if not exists (select 1 from public.verification_documents where owner_user_id = auth.uid() and kind = 'selfie') then
    missing := array_append(missing, 'selfie'::text);
  end if;
  if cardinality(missing) > 0 then
    raise exception 'Application incomplete: %', array_to_string(missing, ', ') using errcode = '23514';
  end if;
  update public.rider_applications
    set status = 'submitted', submitted_at = now(), current_step = 'submitted'
    where id = a.id;
  return 'submitted';
end;
$$;

create or replace function public.submit_partner_application(p_organization_id uuid)
returns public.approval_status language plpgsql security definer set search_path = '' as $$
declare
  a public.partner_applications;
  missing text[] := '{}';
begin
  if not private.is_org_admin(p_organization_id) then
    raise exception 'Only the company admin can submit this application' using errcode = '42501';
  end if;
  select * into a from public.partner_applications where organization_id = p_organization_id for update;
  if not found then raise exception 'No application to submit' using errcode = 'P0002'; end if;
  if a.status not in ('draft', 'rejected') then
    raise exception 'This application has already been submitted' using errcode = '22023';
  end if;
  if cardinality(a.service_areas) = 0 then missing := array_append(missing, 'service_areas'::text); end if;
  if coalesce(a.contact ->> 'name', '') = '' or coalesce(a.contact ->> 'phone', '') = '' then missing := array_append(missing, 'contact'::text); end if;
  if a.fleet = '{}'::jsonb then missing := array_append(missing, 'fleet'::text); end if;
  if a.payout_verified_at is null then missing := array_append(missing, 'bank'::text); end if;
  if a.consent_at is null then missing := array_append(missing, 'consent'::text); end if;
  if not exists (
    select 1 from public.verification_documents where organization_id = p_organization_id and kind = 'operating_licence'
  ) then
    missing := array_append(missing, 'operating_licence'::text);
  end if;
  if cardinality(missing) > 0 then
    raise exception 'Application incomplete: %', array_to_string(missing, ', ') using errcode = '23514';
  end if;
  update public.partner_applications set status = 'submitted', submitted_at = now(), current_step = 'submitted'
    where id = a.id;
  update public.organizations set status = 'submitted', submitted_at = now() where id = p_organization_id;
  return 'submitted';
end;
$$;

-- Business (KYB) submission: needs the three documents in Phase 2 rule 2.
create or replace function public.submit_business_verification(p_organization_id uuid)
returns public.approval_status language plpgsql security definer set search_path = '' as $$
declare
  o public.organizations;
  missing text[] := '{}';
  k text;
begin
  if not private.is_org_admin(p_organization_id) then
    raise exception 'Only the business owner can submit verification' using errcode = '42501';
  end if;
  select * into o from public.organizations where id = p_organization_id and kind = 'merchant' for update;
  if not found then raise exception 'Business not found' using errcode = 'P0002'; end if;
  if o.status not in ('draft', 'rejected') then
    raise exception 'Verification has already been submitted' using errcode = '22023';
  end if;
  foreach k in array array['cac_certificate', 'director_id', 'proof_of_address'] loop
    if not exists (select 1 from public.verification_documents where organization_id = p_organization_id and kind = k) then
      missing := array_append(missing, k::text);
    end if;
  end loop;
  if cardinality(missing) > 0 then
    raise exception 'Verification incomplete: %', array_to_string(missing, ', ') using errcode = '23514';
  end if;
  update public.organizations set status = 'submitted', submitted_at = now() where id = p_organization_id;
  return 'submitted';
end;
$$;

-- Active sessions of the caller (Supabase keeps them in auth.sessions).
create or replace function public.my_sessions()
returns table (id uuid, created_at timestamptz, updated_at timestamptz, user_agent text, ip text, aal text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.created_at, s.updated_at, s.user_agent, host(s.ip), s.aal::text
  from auth.sessions s where s.user_id = auth.uid()
  order by s.updated_at desc nulls last;
$$;

-- Atomic fixed-window rate limit. Returns the hit count in the current window.
create or replace function public.rate_limit_hit(p_key text, p_window_seconds int)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits int;
begin
  insert into public.rate_limit_buckets as b (key, window_start, hits) values (p_key, v_start, 1)
    on conflict (key, window_start) do update set hits = b.hits + 1
    returning hits into v_hits;
  -- Opportunistic cleanup of stale windows.
  delete from public.rate_limit_buckets where window_start < now() - interval '1 day';
  return v_hits;
end;
$$;

create or replace function public.rate_limit_peek(p_key text, p_window_seconds int)
returns int language sql stable security definer set search_path = '' as $$
  select coalesce((select hits from public.rate_limit_buckets
    where key = p_key
      and window_start = to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds)), 0);
$$;

revoke all on function public.rate_limit_hit(text, int) from public, anon, authenticated;
revoke all on function public.rate_limit_peek(text, int) from public, anon, authenticated;
revoke all on function public.my_sessions() from public, anon;
grant execute on function public.my_sessions() to authenticated;
revoke all on function public.submit_rider_application() from public, anon;
grant execute on function public.submit_rider_application() to authenticated;
revoke all on function public.start_partner_application(text, text, text, text, text) from public, anon;
grant execute on function public.start_partner_application(text, text, text, text, text) to authenticated;
revoke all on function public.submit_partner_application(uuid) from public, anon;
grant execute on function public.submit_partner_application(uuid) to authenticated;
revoke all on function public.submit_business_verification(uuid) from public, anon;
grant execute on function public.submit_business_verification(uuid) to authenticated;

-- ----------------------------------------------------------------------------------
-- Triggers: updated_at and append-only
-- ----------------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['profiles', 'addresses', 'organizations', 'rider_applications', 'partner_applications',
    'shipments', 'delivery_jobs'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
  end loop;
  foreach t in array array['auth_events', 'audit_log'] loop
    execute format('create trigger append_only before update or delete on public.%I for each row execute function private.reject_mutation()', t);
  end loop;
  foreach t in array array['profiles', 'addresses', 'user_roles', 'organizations', 'organization_members',
    'rider_applications', 'partner_applications', 'verification_documents', 'staff_invites', 'auth_events',
    'audit_log', 'rate_limit_buckets', 'shipments', 'delivery_jobs'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ----------------------------------------------------------------------------------
-- Grants. Table privileges are deliberately narrow; RLS then filters rows.
-- ----------------------------------------------------------------------------------

revoke all on public.profiles, public.addresses, public.user_roles, public.organizations,
  public.organization_members, public.rider_applications, public.partner_applications,
  public.verification_documents, public.staff_invites, public.auth_events, public.audit_log,
  public.rate_limit_buckets, public.shipments, public.delivery_jobs
  from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, country_code, city, notification_prefs, onboarded_at) on public.profiles to authenticated;

grant select, insert, delete on public.addresses to authenticated;
grant update (label, contact_name, phone, line1, line2, city, region, country_code, postal_code, lat, lng, is_default)
  on public.addresses to authenticated;

grant select on public.user_roles to authenticated;
grant select on public.organizations to authenticated;
grant update (name, business_type, registration_number, address) on public.organizations to authenticated;
grant select on public.organization_members to authenticated;

grant select on public.rider_applications to authenticated;
grant insert (personal, vehicle_type, vehicle_registration, plate_number, service_city_id, current_step, consent_at)
  on public.rider_applications to authenticated;
grant update (personal, vehicle_type, vehicle_registration, plate_number, service_city_id, current_step, consent_at)
  on public.rider_applications to authenticated;

grant select on public.partner_applications to authenticated;
grant update (company, service_areas, routes, fleet, contact, current_step, consent_at)
  on public.partner_applications to authenticated;

grant select, insert, delete on public.verification_documents to authenticated;
grant select on public.staff_invites to authenticated;
grant select on public.auth_events to authenticated;
grant select on public.audit_log to authenticated;
grant select on public.shipments to authenticated;
grant select on public.delivery_jobs to authenticated;

-- ----------------------------------------------------------------------------------
-- Policies
-- ----------------------------------------------------------------------------------

-- Profiles: yourself, and staff for support and reviews.
create policy "own profile" on public.profiles for select to authenticated
  using (id = auth.uid() or private.is_staff());
create policy "update own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Addresses: owner only.
create policy "own addresses" on public.addresses for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Roles: read your own; super admins read all. Writes only via service role / triggers.
create policy "read own roles" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or private.has_role('super_admin'));

-- Organizations: members read theirs; reviewers read all. Admins edit details only
-- while the organization is not yet approved (status is never user-writable).
create policy "members read org" on public.organizations for select to authenticated
  using (private.is_org_member(id) or private.can_review_partners() or private.is_staff());
create policy "admins edit draft org" on public.organizations for update to authenticated
  using (private.is_org_admin(id) and status in ('draft', 'rejected'))
  with check (private.is_org_admin(id) and status in ('draft', 'rejected'));

create policy "members read members" on public.organization_members for select to authenticated
  using (user_id = auth.uid() or private.is_org_admin(organization_id) or private.is_staff());

-- Rider applications: the applicant edits their own draft; reviewers read all.
create policy "read own rider application" on public.rider_applications for select to authenticated
  using (user_id = auth.uid() or private.can_review_partners());
create policy "start rider application" on public.rider_applications for insert to authenticated
  with check (user_id = auth.uid() and status = 'draft');
create policy "edit own draft rider application" on public.rider_applications for update to authenticated
  using (user_id = auth.uid() and status in ('draft', 'rejected'))
  with check (user_id = auth.uid() and status in ('draft', 'rejected'));

create policy "read own partner application" on public.partner_applications for select to authenticated
  using (private.is_org_member(organization_id) or private.can_review_partners());
create policy "edit own draft partner application" on public.partner_applications for update to authenticated
  using (private.is_org_admin(organization_id) and status in ('draft', 'rejected'))
  with check (private.is_org_admin(organization_id) and status in ('draft', 'rejected'));

-- Documents: owner (and their org admins) read; reviewers read; owner uploads.
create policy "read documents" on public.verification_documents for select to authenticated
  using (
    owner_user_id = auth.uid()
    or (organization_id is not null and private.is_org_admin(organization_id))
    or private.can_review_partners()
  );
create policy "upload own documents" on public.verification_documents for insert to authenticated
  with check (
    owner_user_id = auth.uid()
    and status = 'pending'
    and (organization_id is null or private.is_org_admin(organization_id))
  );
create policy "remove own pending documents" on public.verification_documents for delete to authenticated
  using (owner_user_id = auth.uid() and status = 'pending');

create policy "super admins read invites" on public.staff_invites for select to authenticated
  using (private.has_role('super_admin'));

create policy "read own sign-ins" on public.auth_events for select to authenticated
  using (user_id = auth.uid() or private.has_role('super_admin'));

create policy "admins read audit log" on public.audit_log for select to authenticated
  using (private.has_any_role(array['super_admin', 'country_admin']::public.app_role[]));

-- Shipments (A5): senders, receivers, their merchant org, the approved rider or
-- approved partner company assigned a job on it, and staff.
create policy "read shipments" on public.shipments for select to authenticated
  using (
    sender_user_id = auth.uid()
    or receiver_user_id = auth.uid()
    or (organization_id is not null and private.is_org_member(organization_id))
    or (
      private.is_approved_rider()
      and exists (
        select 1 from public.delivery_jobs j
        where j.shipment_id = shipments.id and j.rider_id = auth.uid() and j.status in ('assigned', 'in_progress', 'completed')
      )
    )
    or exists (
      select 1 from public.delivery_jobs j
      where j.shipment_id = shipments.id and j.partner_org_id is not null
        and j.status in ('assigned', 'in_progress', 'completed')
        and private.is_approved_partner_member(j.partner_org_id)
    )
    or private.is_staff()
  );

-- Riders see only jobs assigned to them, and only while approved.
create policy "read delivery jobs" on public.delivery_jobs for select to authenticated
  using (
    (rider_id = auth.uid() and private.is_approved_rider())
    or (partner_org_id is not null and private.is_approved_partner_member(partner_org_id))
    or private.has_any_role(array['super_admin', 'country_admin', 'office_manager', 'operations_manager',
      'support_agent']::public.app_role[])
  );

-- ----------------------------------------------------------------------------------
-- Storage: private `kyc` bucket. Files live under `<user id>/...`.
-- ----------------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kyc', 'kyc', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "kyc upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'kyc' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "kyc read own or reviewer" on storage.objects for select to authenticated
  using (bucket_id = 'kyc' and ((storage.foldername(name))[1] = auth.uid()::text or private.can_review_partners()));
create policy "kyc delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'kyc' and (storage.foldername(name))[1] = auth.uid()::text);
