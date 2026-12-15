-- Phase 3: network, locked quotes, parcel declarations, payments and accounting.
-- Placeholder launch prices remain unpublished until JMS signs them off.

create table public.countries (
  code text primary key check (code ~ '^[A-Z]{2}$'),
  name text not null,
  currency text not null check (currency in ('NGN','GHS'))
);
create table public.regions (
  id text primary key,
  country_code text not null references public.countries(code),
  name text not null
);
create table public.cities (
  id text primary key,
  region_id text references public.regions(id),
  country_code text not null references public.countries(code),
  name text not null,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180)
);
create table public.offices (
  id text primary key,
  city_id text not null references public.cities(id),
  name text not null,
  address text not null,
  kind text not null check (kind in ('head_office','hub','drop_off')),
  hours text,
  lat double precision,
  lng double precision,
  is_active boolean not null default true
);
create table public.customs_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table public.routes (
  id text primary key,
  origin_city_id text not null references public.cities(id),
  destination_city_id text not null references public.cities(id),
  service_tier text not null check (service_tier in ('express','standard','air_express','road','sea')),
  is_active boolean not null default false,
  transit_days_min int not null check (transit_days_min >= 0),
  transit_days_max int not null check (transit_days_max >= transit_days_min),
  requires_customs boolean not null default false,
  customs_template_id uuid references public.customs_templates(id),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(origin_city_id,destination_city_id,service_tier)
);
create table public.route_partners (
  route_id text not null references public.routes(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  primary key(route_id,organization_id)
);
create table public.rate_cards (
  id uuid primary key default gen_random_uuid(),
  route_id text not null references public.routes(id),
  version int not null check(version > 0),
  currency text not null check(currency in ('NGN','GHS')),
  basis text not null check(basis in ('weight','cbm')),
  base_rate bigint not null check(base_rate >= 0),
  per_unit_rate bigint not null check(per_unit_rate >= 0),
  route_rate_multiplier_bps int not null check(route_rate_multiplier_bps > 0),
  volumetric_divisor int not null check(volumetric_divisor > 0),
  fuel_surcharge_bps int not null check(fuel_surcharge_bps >= 0),
  customs_handling_fee bigint not null check(customs_handling_fee >= 0),
  margin_bps int not null check(margin_bps >= 0),
  min_charge bigint not null check(min_charge >= 0),
  effective_from timestamptz not null,
  effective_to timestamptz,
  is_published boolean not null default false,
  placeholder boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(route_id,version),
  check(effective_to is null or effective_to > effective_from)
);
create index rate_cards_active on public.rate_cards(route_id,effective_from desc) where is_published;
create or replace function private.protect_rate_card() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op='DELETE' then raise exception 'Rate cards are versioned and cannot be deleted' using errcode='42501'; end if;
  if old.is_published and (
    new.route_id is distinct from old.route_id or new.currency is distinct from old.currency or
    new.basis is distinct from old.basis or new.base_rate is distinct from old.base_rate or
    new.per_unit_rate is distinct from old.per_unit_rate or
    new.route_rate_multiplier_bps is distinct from old.route_rate_multiplier_bps or
    new.volumetric_divisor is distinct from old.volumetric_divisor or
    new.fuel_surcharge_bps is distinct from old.fuel_surcharge_bps or
    new.customs_handling_fee is distinct from old.customs_handling_fee or
    new.margin_bps is distinct from old.margin_bps or new.min_charge is distinct from old.min_charge or
    new.effective_from is distinct from old.effective_from or new.is_published is distinct from old.is_published
  ) then raise exception 'Published rate values cannot change; create a new version' using errcode='42501'; end if;
  return new;
end $$;
create trigger protect_rate_card before update or delete on public.rate_cards
  for each row execute function private.protect_rate_card();

create or replace function public.publish_rate_card(p_rate_card_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.rate_cards; begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into c from public.rate_cards where id=p_rate_card_id for update;
  if not found or c.is_published or c.placeholder then raise exception 'Rate card is not publishable' using errcode='22023'; end if;
  perform 1 from public.routes where id=c.route_id for update;
  if exists(select 1 from public.rate_cards x where x.route_id=c.route_id and x.is_published
    and x.effective_from >= c.effective_from) then
    raise exception 'Effective date must follow the current published rate' using errcode='22023'; end if;
  update public.rate_cards set effective_to=c.effective_from where route_id=c.route_id and is_published
    and (effective_to is null or effective_to>c.effective_from);
  update public.rate_cards set is_published=true where id=c.id;
end $$;
revoke all on function public.publish_rate_card(uuid) from public,anon,authenticated;
grant execute on function public.publish_rate_card(uuid) to service_role;
create table public.insurance_options (
  id text primary key,
  name text not null,
  premium_bps int not null check(premium_bps >= 0),
  max_cover_minor bigint not null check(max_cover_minor >= 0),
  currency text not null check(currency in ('NGN','GHS')),
  is_active boolean not null default false,
  placeholder boolean not null default true
);

create table public.booking_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  organization_id uuid references public.organizations(id),
  data jsonb not null default '{}'::jsonb check(jsonb_typeof(data)='object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  organization_id uuid references public.organizations(id),
  route_id text not null references public.routes(id),
  rate_card_id uuid not null references public.rate_cards(id),
  amount_minor bigint not null check(amount_minor > 0),
  currency text not null check(currency in ('NGN','GHS')),
  breakdown jsonb not null check(jsonb_typeof(breakdown)='object'),
  booking_data jsonb not null check(jsonb_typeof(booking_data)='object'),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index quotes_owner on public.quotes(user_id,created_at desc);
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes(id),
  user_id uuid not null references auth.users(id),
  shipment_id uuid unique references public.shipments(id),
  provider text not null check(provider in ('paystack','flutterwave','wallet','credit')),
  reference text not null unique,
  provider_transaction_id text,
  amount_minor bigint not null check(amount_minor > 0),
  currency text not null check(currency in ('NGN','GHS')),
  status text not null default 'pending' check(status in ('pending','verified','failed','refunded')),
  initialized_at timestamptz not null default now(),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index payments_provider_transaction on public.payments(provider,provider_transaction_id) where provider_transaction_id is not null;
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_key text not null,
  payment_id uuid references public.payments(id),
  event_type text not null,
  received_at timestamptz not null default now(),
  unique(provider,event_key)
);
alter table public.shipments
  add column route_id text references public.routes(id),
  add column quote_id uuid unique references public.quotes(id),
  add column pickup_address jsonb,
  add column delivery_address jsonb,
  add column receiver_name text,
  add column paid_amount_minor bigint check(paid_amount_minor >= 0),
  add column paid_currency text check(paid_currency in ('NGN','GHS'));
create table public.shipment_parcels (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments(id) on delete restrict,
  quantity int not null check(quantity > 0),
  actual_grams int not null check(actual_grams > 0),
  length_mm int not null check(length_mm > 0),
  width_mm int not null check(width_mm > 0),
  height_mm int not null check(height_mm > 0),
  created_at timestamptz not null default now()
);
create table public.shipment_items (
  id uuid primary key default gen_random_uuid(),
  parcel_id uuid not null references public.shipment_parcels(id) on delete restrict,
  description text not null check(length(description) between 3 and 500),
  category text not null,
  quantity int not null check(quantity > 0),
  declared_value_minor bigint not null check(declared_value_minor >= 0),
  hs_code text,
  origin_country text check(origin_country ~ '^[A-Z]{2}$')
);
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null unique references public.shipments(id),
  invoice_number text not null unique,
  currency text not null,
  subtotal_minor bigint not null check(subtotal_minor >= 0),
  tax_minor bigint not null default 0 check(tax_minor >= 0),
  total_minor bigint not null check(total_minor >= 0),
  issued_at timestamptz not null default now()
);

-- Wallet balance is always derived from journal entries. Clients cannot mutate it.
create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id),
  organization_id uuid references public.organizations(id),
  currency text not null check(currency in ('NGN','GHS')),
  created_at timestamptz not null default now(),
  check ((user_id is null) <> (organization_id is null)),
  unique(user_id,currency), unique(organization_id,currency)
);
create table public.ledger_accounts (
  id uuid primary key default gen_random_uuid(),
  wallet_id uuid references public.wallets(id),
  code text not null,
  currency text not null check(currency in ('NGN','GHS')),
  unique(wallet_id,code)
);
create table public.ledger_transactions (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  kind text not null,
  created_at timestamptz not null default now()
);
create table public.ledger_entries (
  id bigint generated always as identity primary key,
  transaction_id uuid not null references public.ledger_transactions(id),
  account_id uuid not null references public.ledger_accounts(id),
  amount_minor bigint not null check(amount_minor <> 0),
  created_at timestamptz not null default now()
);
create unique index ledger_system_accounts on public.ledger_accounts(code) where wallet_id is null;
create or replace function private.protect_ledger_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_setting('jms.ledger_write',true) is distinct from 'on' then
    raise exception 'Use the ledger transfer workflow' using errcode='42501'; end if;
  return new;
end $$;
create trigger protect_ledger_insert before insert on public.ledger_entries
  for each row execute function private.protect_ledger_insert();
create trigger ledger_entries_append_only before update or delete on public.ledger_entries
  for each row execute function private.reject_mutation();

create or replace function public.post_ledger_transfer(
  p_reference text,p_kind text,p_debit_account uuid,p_credit_account uuid,p_amount_minor bigint
) returns uuid language plpgsql security definer set search_path = '' as $$
declare d public.ledger_accounts; c public.ledger_accounts; v_id uuid; begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  if p_amount_minor <= 0 or p_debit_account=p_credit_account then
    raise exception 'Invalid ledger transfer' using errcode='22023'; end if;
  select * into d from public.ledger_accounts where id=p_debit_account;
  select * into c from public.ledger_accounts where id=p_credit_account;
  if d.currency is distinct from c.currency then
    raise exception 'Ledger currency mismatch' using errcode='22023'; end if;
  insert into public.ledger_transactions(reference,kind) values(p_reference,p_kind) returning id into v_id;
  perform set_config('jms.ledger_write','on',true);
  insert into public.ledger_entries(transaction_id,account_id,amount_minor) values
    (v_id,p_debit_account,-p_amount_minor),(v_id,p_credit_account,p_amount_minor);
  perform set_config('jms.ledger_write','off',true);
  return v_id;
end $$;
revoke all on function public.post_ledger_transfer(text,text,uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.post_ledger_transfer(text,text,uuid,uuid,bigint) to service_role;

create sequence public.tracking_number_seq;

-- Service-role only. Provider status, amount and currency are verified independently
-- by the server before calling this function. Row locking makes retries idempotent.
create or replace function public.finalize_verified_payment(
  p_payment_id uuid, p_provider_transaction_id text, p_amount_minor bigint, p_currency text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  p public.payments;
  q public.quotes;
  r public.routes;
  v_shipment_id uuid;
  v_tracking text;
  v_parcel jsonb;
  v_item jsonb;
  v_parcel_id uuid;
  v_number bigint;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into p from public.payments where id=p_payment_id for update;
  if not found then raise exception 'Payment not found' using errcode='22023'; end if;
  if p.shipment_id is not null then return p.shipment_id; end if;
  if p.provider not in ('paystack','flutterwave') or p.status <> 'pending' then
    raise exception 'Payment cannot be finalized' using errcode='22023'; end if;
  select * into q from public.quotes where id=p.quote_id;
  select * into r from public.routes where id=q.route_id;
  if p.amount_minor <> q.amount_minor or p.currency <> q.currency
     or p_amount_minor <> p.amount_minor or p_currency <> p.currency then
    raise exception 'Payment mismatch or route closed' using errcode='22023'; end if;
  if nullif(p_provider_transaction_id,'') is null then raise exception 'Missing provider transaction' using errcode='22023'; end if;
  v_number := nextval('public.tracking_number_seq');
  if v_number > 999999 then raise exception 'Tracking sequence exhausted' using errcode='22023'; end if;
  v_tracking := 'JMS-' || (select country_code from public.cities where id=r.origin_city_id)
    || '-' || (select country_code from public.cities where id=r.destination_city_id)
    || '-' || lpad(v_number::text,6,'0');
  insert into public.shipments(tracking_id,sender_user_id,organization_id,receiver_phone,receiver_email,
    origin_city_id,destination_city_id,route_id,quote_id,pickup_address,delivery_address,
    receiver_name,paid_amount_minor,paid_currency,eta)
  values(v_tracking,p.user_id,q.organization_id,q.booking_data->>'receiverPhone',
    q.booking_data->>'receiverEmail',r.origin_city_id,r.destination_city_id,r.id,q.id,
    q.booking_data->'pickupAddress',q.booking_data->'deliveryAddress',
    q.booking_data->>'receiverName',q.amount_minor,q.currency,
    now() + make_interval(days => r.transit_days_max)) returning id into v_shipment_id;
  for v_parcel in select value from jsonb_array_elements(q.booking_data->'parcels') loop
    insert into public.shipment_parcels(shipment_id,quantity,actual_grams,length_mm,width_mm,height_mm)
      values(v_shipment_id,(v_parcel->>'quantity')::int,(v_parcel->>'actualGrams')::int,
        (v_parcel->>'lengthMm')::int,(v_parcel->>'widthMm')::int,(v_parcel->>'heightMm')::int)
      returning id into v_parcel_id;
    for v_item in select value from jsonb_array_elements(v_parcel->'items') loop
      insert into public.shipment_items(parcel_id,description,category,quantity,declared_value_minor,hs_code,origin_country)
        values(v_parcel_id,v_item->>'description',v_item->>'category',(v_item->>'quantity')::int,
          (v_item->>'declaredValueMinor')::bigint,v_item->>'hsCode',v_item->>'originCountry');
    end loop;
  end loop;
  insert into public.invoices(shipment_id,invoice_number,currency,subtotal_minor,total_minor)
    values(v_shipment_id,'INV-'||v_tracking,q.currency,q.amount_minor,q.amount_minor);
  update public.payments set status='verified',verified_at=now(),shipment_id=v_shipment_id,
    provider_transaction_id=p_provider_transaction_id where id=p.id;
  if nullif(q.booking_data->>'draftId','') is not null then
    delete from public.booking_drafts where id=(q.booking_data->>'draftId')::uuid and user_id=p.user_id;
  end if;
  return v_shipment_id;
end $$;
revoke all on function public.finalize_verified_payment(uuid,text,bigint,text) from public,anon,authenticated;
grant execute on function public.finalize_verified_payment(uuid,text,bigint,text) to service_role;

-- Read policies only. All financial writes run through trusted server workflows.
do $$ declare t text; begin
  foreach t in array array['countries','regions','cities','offices','customs_templates','routes',
    'route_partners','rate_cards','insurance_options','booking_drafts','quotes','payments',
    'payment_events','shipment_parcels','shipment_items','invoices','wallets',
    'ledger_accounts','ledger_transactions','ledger_entries'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon,authenticated',t);
  end loop;
end $$;
grant select on public.countries,public.regions,public.cities,public.offices,public.routes,
  public.rate_cards,public.insurance_options to anon,authenticated;
create policy "public network" on public.countries for select to anon,authenticated using(true);
create policy "public regions" on public.regions for select to anon,authenticated using(true);
create policy "public cities" on public.cities for select to anon,authenticated using(true);
create policy "public offices" on public.offices for select to anon,authenticated using(is_active);
create policy "public active routes" on public.routes for select to anon,authenticated using(is_active);
create policy "public published rates" on public.rate_cards for select to anon,authenticated using(is_published and not placeholder);
create policy "public insurance" on public.insurance_options for select to anon,authenticated using(is_active and not placeholder);
grant select on public.booking_drafts,public.quotes,public.payments,public.shipment_parcels,
  public.shipment_items,public.invoices,public.wallets,public.ledger_entries to authenticated;
create policy "own drafts" on public.booking_drafts for select to authenticated using(user_id=auth.uid());
create policy "own quotes" on public.quotes for select to authenticated using(user_id=auth.uid());
create policy "own payments" on public.payments for select to authenticated using(user_id=auth.uid());
create policy "visible parcels" on public.shipment_parcels for select to authenticated using(
  exists(select 1 from public.shipments s where s.id=shipment_id));
create policy "visible items" on public.shipment_items for select to authenticated using(
  exists(select 1 from public.shipment_parcels p join public.shipments s on s.id=p.shipment_id where p.id=parcel_id));
create policy "visible invoices" on public.invoices for select to authenticated using(
  exists(select 1 from public.shipments s where s.id=shipment_id));
create policy "own wallets" on public.wallets for select to authenticated using(
  user_id=auth.uid() or (organization_id is not null and private.is_org_member(organization_id)));
create policy "own ledger entries" on public.ledger_entries for select to authenticated using(
  exists(select 1 from public.ledger_accounts a join public.wallets w on w.id=a.wallet_id
    where a.id=account_id and (w.user_id=auth.uid() or (w.organization_id is not null and private.is_org_member(w.organization_id)))));

create trigger routes_updated_at before update on public.routes for each row execute function private.set_updated_at();
create trigger drafts_updated_at before update on public.booking_drafts for each row execute function private.set_updated_at();
create trigger payments_updated_at before update on public.payments for each row execute function private.set_updated_at();
