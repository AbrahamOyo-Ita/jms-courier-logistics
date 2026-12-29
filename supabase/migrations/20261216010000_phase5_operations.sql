-- Phase 5 operational records. Mutations are performed by audited server actions.
create table public.shipment_measurements (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments(id),
  parcel_id uuid not null references public.shipment_parcels(id),
  recorded_by uuid not null references auth.users(id),
  actual_grams int not null check(actual_grams > 0),
  length_mm int not null check(length_mm > 0),
  width_mm int not null check(width_mm > 0),
  height_mm int not null check(height_mm > 0),
  old_amount_minor bigint not null check(old_amount_minor >= 0),
  new_amount_minor bigint not null check(new_amount_minor >= 0),
  currency text not null check(currency in ('NGN','GHS')),
  reason text not null check(length(reason) between 3 and 1000),
  status text not null check(status in ('accepted','payment_due','refund_due')),
  created_at timestamptz not null default now()
);
create index measurements_shipment on public.shipment_measurements(shipment_id,created_at desc);
create table public.hub_content_checks (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments(id),
  verified_by uuid not null references auth.users(id),
  outcome text not null check(outcome in ('matched','discrepancy','rejected')),
  note text not null check(length(note) between 3 and 1000),
  photo_path text,
  created_at timestamptz not null default now()
);
create table public.manifests (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  origin_office_id text not null references public.offices(id),
  destination_city_id text not null references public.cities(id),
  partner_org_id uuid references public.organizations(id),
  status text not null default 'open' check(status in ('open','dispatched','received','cancelled')),
  created_by uuid not null references auth.users(id),
  dispatched_at timestamptz,
  received_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.manifest_shipments (
  manifest_id uuid not null references public.manifests(id),
  shipment_id uuid not null references public.shipments(id),
  bag_code text,
  scanned_at timestamptz not null default now(),
  primary key(manifest_id,shipment_id)
);

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  contact_message_id uuid unique references public.contact_messages(id),
  customer_user_id uuid references auth.users(id),
  shipment_id uuid references public.shipments(id),
  subject text not null check(length(subject) between 3 and 200),
  description text not null check(length(description) between 3 and 5000),
  status text not null default 'open' check(status in ('open','waiting_customer','resolved','closed')),
  priority text not null default 'normal' check(priority in ('normal','high','urgent')),
  assigned_to uuid references auth.users(id),
  sla_due_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.support_replies (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id),
  author_id uuid not null references auth.users(id),
  body text not null check(length(body) between 1 and 5000),
  visibility text not null check(visibility in ('internal','customer')),
  created_at timestamptz not null default now()
);
create table public.canned_replies (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  is_active boolean not null default true
);
create table public.claims (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments(id),
  claimant_user_id uuid references auth.users(id),
  kind text not null check(kind in ('damaged','delayed','lost')),
  description text not null check(length(description) between 10 and 5000),
  status text not null default 'open' check(status in ('open','investigating','approved','denied','paid')),
  claimed_amount_minor bigint check(claimed_amount_minor >= 0),
  approved_amount_minor bigint check(approved_amount_minor >= 0),
  currency text check(currency in ('NGN','GHS')),
  evidence_path text,
  assigned_to uuid references auth.users(id),
  decision_note text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index claims_shipment on public.claims(shipment_id,created_at desc);
create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id),
  claim_id uuid references public.claims(id),
  reference text not null unique,
  provider_refund_id text,
  amount_minor bigint not null check(amount_minor > 0),
  currency text not null check(currency in ('NGN','GHS')),
  status text not null default 'requested' check(status in ('requested','processing','completed','failed')),
  reason text not null check(length(reason) between 3 and 1000),
  requested_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index refunds_payment on public.refunds(payment_id,created_at desc);
create table public.credit_limits (
  organization_id uuid primary key references public.organizations(id),
  currency text not null check(currency in ('NGN','GHS')),
  limit_minor bigint not null check(limit_minor >= 0),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now()
);

do $$ declare t text; begin
  foreach t in array array['shipment_measurements','hub_content_checks','manifests','manifest_shipments',
    'support_tickets','support_replies','canned_replies','claims','refunds','credit_limits'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon,authenticated',t);
  end loop;
end $$;
grant select on public.support_tickets,public.support_replies,public.claims to authenticated;
create policy "customer sees own ticket" on public.support_tickets for select to authenticated
  using(customer_user_id=auth.uid());
create policy "customer sees replies" on public.support_replies for select to authenticated
  using(visibility='customer' and exists(select 1 from public.support_tickets t where t.id=ticket_id));
create policy "customer sees own claim" on public.claims for select to authenticated
  using(claimant_user_id=auth.uid());
create trigger support_tickets_updated_at before update on public.support_tickets for each row execute function private.set_updated_at();
create trigger claims_updated_at before update on public.claims for each row execute function private.set_updated_at();
create trigger refunds_updated_at before update on public.refunds for each row execute function private.set_updated_at();
