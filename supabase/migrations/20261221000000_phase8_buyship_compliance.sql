-- Phase 8: Buy & Ship, customer claims and support tickets, sender KYC, HS codes and the
-- duties disclosure. Money is integer minor units with a currency (A5.6); Buy & Ship
-- payments go through the double-entry ledger (A5.7). Writes run from audited server
-- actions with the service role; customers only read their own rows.

-- ---------------------------------------------------------------------------------
-- Notifications that are not tied to a tracking event or a rider job (Buy & Ship
-- status, claim decisions, support replies). One row per user per source key.
-- ---------------------------------------------------------------------------------
alter table public.notifications alter column shipment_id drop not null;
alter table public.notifications add column if not exists source_key text
  check (source_key is null or length(source_key) between 3 and 200);
alter table public.notifications drop constraint if exists notification_source;
alter table public.notifications add constraint notification_source
  check (num_nonnulls(event_id, job_id, source_key) = 1);
create unique index if not exists notification_source_user
  on public.notifications(user_id, source_key) where source_key is not null;

-- ---------------------------------------------------------------------------------
-- HS codes (seeded in 20261221010000_hs_codes_seed.sql). Public read for suggestions.
-- ---------------------------------------------------------------------------------
create table public.hs_codes (
  code text primary key check (code ~ '^[0-9]{4}\.[0-9]{2}$'),
  description text not null check (length(description) between 3 and 300),
  keywords text not null default '' check (length(keywords) <= 500)
);
alter table public.hs_codes enable row level security;
revoke all on public.hs_codes from anon, authenticated;
grant select on public.hs_codes to anon, authenticated;
create policy "anyone reads hs codes" on public.hs_codes for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------------
-- Compliance settings: the declared value above which a personal sender must pass an
-- identity check before an international booking. Values are placeholders until JMS
-- confirms them (docs/placeholders.md); staff edit them in /admin/settings/compliance.
-- ---------------------------------------------------------------------------------
create table public.compliance_settings (
  currency text primary key check (currency in ('NGN','GHS')),
  kyc_threshold_minor bigint not null check (kyc_threshold_minor >= 0),
  is_placeholder boolean not null default true,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
insert into public.compliance_settings(currency, kyc_threshold_minor) values
  ('NGN', 50000000), ('GHS', 500000)
on conflict do nothing;
alter table public.compliance_settings enable row level security;
revoke all on public.compliance_settings from anon, authenticated;
grant select on public.compliance_settings to authenticated;
create policy "signed-in users read compliance settings" on public.compliance_settings
  for select to authenticated using (true);
create trigger compliance_settings_updated_at before update on public.compliance_settings
  for each row execute function private.set_updated_at();

-- Sender identity checks. Only the last four characters of the ID number are stored;
-- the document image lives in the private `kyc` bucket under the user's own folder.
create table public.sender_kyc (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (length(full_name) between 2 and 120),
  date_of_birth date not null check (date_of_birth < current_date),
  id_type text not null check (id_type in ('nin','international_passport','drivers_licence','voters_card','ghana_card')),
  id_number_last4 text not null check (id_number_last4 ~ '^[A-Za-z0-9]{4}$'),
  document_path text not null check (split_part(document_path, '/', 1) = user_id::text),
  selfie_path text check (selfie_path is null or split_part(selfie_path, '/', 1) = user_id::text),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  review_note text check (review_note is null or length(review_note) <= 1000),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sender_kyc_pending on public.sender_kyc(submitted_at) where status = 'pending';
alter table public.sender_kyc enable row level security;
revoke all on public.sender_kyc from anon, authenticated;
grant select on public.sender_kyc to authenticated;
create policy "own identity check" on public.sender_kyc for select to authenticated
  using (user_id = auth.uid() or private.is_staff());
create trigger sender_kyc_updated_at before update on public.sender_kyc
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------------
-- Claims: evidence files and one open claim per shipment and kind.
-- ---------------------------------------------------------------------------------
create table public.claim_evidence (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.claims(id) on delete cascade,
  storage_path text not null unique check (split_part(storage_path, '/', 1) = claim_id::text),
  content_type text not null check (content_type in ('image/jpeg','image/png','image/webp','application/pdf')),
  size_bytes int not null check (size_bytes between 1 and 10485760),
  uploaded_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index claim_evidence_claim on public.claim_evidence(claim_id, created_at);
alter table public.claim_evidence enable row level security;
revoke all on public.claim_evidence from anon, authenticated;
grant select on public.claim_evidence to authenticated;
create policy "claimant or staff reads evidence" on public.claim_evidence for select to authenticated
  using (private.is_staff() or exists (select 1 from public.claims c where c.id = claim_id and c.claimant_user_id = auth.uid()));
create unique index if not exists claims_one_open_per_kind on public.claims(shipment_id, kind)
  where status in ('open','investigating','approved');

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
  values ('claim-evidence', 'claim-evidence', false, 10485760,
    array['image/jpeg','image/png','image/webp','application/pdf'])
  on conflict (id) do nothing;

-- Customer tickets: a short public reference, and customers may read their own replies.
alter table public.support_tickets add column if not exists category text not null default 'other'
  check (category in ('shipping','tracking','payments','customs','business','buy_and_ship','account','other'));
alter table public.support_tickets add column if not exists buy_ship_request_id uuid;

-- ---------------------------------------------------------------------------------
-- Buy & Ship: JMS buys from an overseas store on the customer's behalf and ships it.
-- ---------------------------------------------------------------------------------
insert into public.ledger_accounts(code, currency) values
  ('buy_ship_held_ngn','NGN'), ('buy_ship_held_ghs','GHS')
on conflict do nothing;

-- Service fee rule per payment currency. Quotes are refused while a rule is still a
-- placeholder: the client has not decided the fee structure yet (BUILD_PROMPT C7).
create table public.buy_ship_fee_rules (
  currency text primary key check (currency in ('NGN','GHS')),
  percent_bps int not null check (percent_bps between 0 and 10000),
  min_fee_minor bigint not null check (min_fee_minor >= 0),
  flat_fee_minor bigint not null default 0 check (flat_fee_minor >= 0),
  is_placeholder boolean not null default true,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
insert into public.buy_ship_fee_rules(currency, percent_bps, min_fee_minor) values
  ('NGN', 1000, 500000), ('GHS', 1000, 5000)
on conflict do nothing;
alter table public.buy_ship_fee_rules enable row level security;
revoke all on public.buy_ship_fee_rules from anon, authenticated;
grant select on public.buy_ship_fee_rules to anon, authenticated;
create policy "anyone reads buy and ship fees" on public.buy_ship_fee_rules for select to anon, authenticated using (true);
create trigger buy_ship_fee_rules_updated_at before update on public.buy_ship_fee_rules
  for each row execute function private.set_updated_at();

create or replace function public.buy_ship_fee(p_currency text, p_item_cost_minor bigint)
returns bigint language sql stable security definer set search_path = '' as $$
  select greatest(r.min_fee_minor, round(p_item_cost_minor * r.percent_bps / 10000.0)::bigint) + r.flat_fee_minor
  from public.buy_ship_fee_rules r where r.currency = p_currency;
$$;
grant execute on function public.buy_ship_fee(text, bigint) to anon, authenticated;

create sequence public.buy_ship_seq;
create table public.buy_ship_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('BS-' || lpad(nextval('public.buy_ship_seq')::text, 6, '0')),
  user_id uuid not null references auth.users(id),
  status text not null default 'requested' check (status in
    ('requested','quoted','paid','purchased','received_at_hub','shipped','delivered','cancelled')),
  destination_city_id text not null references public.cities(id),
  delivery_address jsonb not null,
  currency text not null check (currency in ('NGN','GHS')),
  customer_note text check (customer_note is null or length(customer_note) <= 2000),
  item_cost_minor bigint check (item_cost_minor >= 0),
  service_fee_minor bigint check (service_fee_minor >= 0),
  shipping_minor bigint check (shipping_minor >= 0),
  duties_estimate_minor bigint check (duties_estimate_minor >= 0),
  total_minor bigint check (total_minor > 0),
  fee_rule jsonb,
  quote_note text check (quote_note is null or length(quote_note) <= 2000),
  quoted_by uuid references auth.users(id),
  quoted_at timestamptz,
  quote_expires_at timestamptz,
  payment_reference text unique,
  checkout_url text check (checkout_url is null or checkout_url ~ '^https://'),
  payment_provider text check (payment_provider in ('paystack','flutterwave','wallet')),
  provider_transaction_id text,
  paid_at timestamptz,
  store_order_ref text check (store_order_ref is null or length(store_order_ref) <= 200),
  inbound_tracking text check (inbound_tracking is null or length(inbound_tracking) <= 120),
  shipment_id uuid references public.shipments(id),
  cancel_reason text check (cancel_reason is null or length(cancel_reason) <= 1000),
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (total_minor is null or total_minor =
    coalesce(item_cost_minor,0) + coalesce(service_fee_minor,0) + coalesce(shipping_minor,0) + coalesce(duties_estimate_minor,0))
);
create index buy_ship_requests_user on public.buy_ship_requests(user_id, created_at desc);
create index buy_ship_requests_status on public.buy_ship_requests(status, created_at desc);
alter table public.support_tickets add constraint support_tickets_buy_ship_fk
  foreign key (buy_ship_request_id) references public.buy_ship_requests(id);

create table public.buy_ship_items (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.buy_ship_requests(id) on delete cascade,
  product_url text not null check (product_url ~ '^https?://' and length(product_url) <= 2000),
  description text not null check (length(description) between 3 and 500),
  options text check (options is null or length(options) <= 300),
  quantity int not null check (quantity between 1 and 1000),
  unit_price_minor bigint not null check (unit_price_minor >= 0),
  price_currency text not null check (price_currency ~ '^[A-Z]{3}$'),
  position int not null default 0
);
create index buy_ship_items_request on public.buy_ship_items(request_id, position);

-- Append-only status history (same rule as tracking events).
create table public.buy_ship_events (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.buy_ship_requests(id),
  status text not null,
  note text check (note is null or length(note) <= 2000),
  actor_id uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index buy_ship_events_request on public.buy_ship_events(request_id, id);
create trigger buy_ship_events_append_only before update or delete on public.buy_ship_events
  for each row execute function private.reject_mutation();

alter table public.buy_ship_requests enable row level security;
alter table public.buy_ship_items enable row level security;
alter table public.buy_ship_events enable row level security;
revoke all on public.buy_ship_requests, public.buy_ship_items, public.buy_ship_events from anon, authenticated;
grant select on public.buy_ship_requests, public.buy_ship_items, public.buy_ship_events to authenticated;
create policy "own buy and ship requests" on public.buy_ship_requests for select to authenticated
  using (user_id = auth.uid() or private.is_staff());
create policy "own buy and ship items" on public.buy_ship_items for select to authenticated
  using (exists (select 1 from public.buy_ship_requests r where r.id = request_id));
create policy "own buy and ship events" on public.buy_ship_events for select to authenticated
  using (exists (select 1 from public.buy_ship_requests r where r.id = request_id));
create trigger buy_ship_requests_updated_at before update on public.buy_ship_requests
  for each row execute function private.set_updated_at();

create or replace function private.buy_ship_event(p_id uuid, p_status text, p_note text, p_actor uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.buy_ship_events(request_id, status, note, actor_id) values (p_id, p_status, p_note, p_actor);
$$;
revoke all on function private.buy_ship_event(uuid,text,text,uuid) from public, anon, authenticated;

-- Staff quote: item cost (converted to the payment currency), shipping and a duties
-- estimate are entered by JMS; the service fee comes from the confirmed fee rule.
create or replace function public.quote_buy_ship_request(
  p_id uuid, p_item_cost_minor bigint, p_shipping_minor bigint, p_duties_minor bigint,
  p_expires_at timestamptz, p_note text, p_actor uuid
) returns bigint language plpgsql security definer set search_path = '' as $$
declare r public.buy_ship_requests; f public.buy_ship_fee_rules; v_fee bigint; v_total bigint;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into r from public.buy_ship_requests where id = p_id for update;
  if not found then raise exception 'Request not found' using errcode='22023'; end if;
  if r.status not in ('requested','quoted') then raise exception 'Request can no longer be quoted' using errcode='22023'; end if;
  -- A card checkout already opened for this quote could still be paid: never re-price under it.
  if r.payment_reference is not null then
    raise exception 'The customer has started paying this quote. Cancel it and ask for a new request to change the price' using errcode='22023'; end if;
  select * into f from public.buy_ship_fee_rules where currency = r.currency;
  if not found or f.is_placeholder then
    raise exception 'The Buy & Ship fee rule is not confirmed yet' using errcode='22023'; end if;
  if p_item_cost_minor <= 0 or p_shipping_minor < 0 or p_duties_minor < 0 then
    raise exception 'Invalid quote amounts' using errcode='22023'; end if;
  if p_expires_at <= now() then raise exception 'Quote expiry must be in the future' using errcode='22023'; end if;
  v_fee := public.buy_ship_fee(r.currency, p_item_cost_minor);
  v_total := p_item_cost_minor + v_fee + p_shipping_minor + p_duties_minor;
  update public.buy_ship_requests set status = 'quoted', item_cost_minor = p_item_cost_minor,
    service_fee_minor = v_fee, shipping_minor = p_shipping_minor, duties_estimate_minor = p_duties_minor,
    total_minor = v_total, quote_note = nullif(trim(p_note), ''), quoted_by = p_actor, quoted_at = now(),
    quote_expires_at = p_expires_at,
    fee_rule = jsonb_build_object('percent_bps', f.percent_bps, 'min_fee_minor', f.min_fee_minor, 'flat_fee_minor', f.flat_fee_minor)
  where id = p_id;
  perform private.buy_ship_event(p_id, 'quoted', nullif(trim(p_note), ''), p_actor);
  return v_total;
end $$;
revoke all on function public.quote_buy_ship_request(uuid,bigint,bigint,bigint,timestamptz,text,uuid) from public, anon, authenticated;
grant execute on function public.quote_buy_ship_request(uuid,bigint,bigint,bigint,timestamptz,text,uuid) to service_role;

-- Card payment confirmed by the provider (exact amount and currency only). Idempotent.
create or replace function public.finalize_buy_ship_payment(
  p_reference text, p_provider_transaction_id text, p_amount_minor bigint, p_currency text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare r public.buy_ship_requests;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into r from public.buy_ship_requests where payment_reference = p_reference for update;
  if not found then raise exception 'Buy & Ship payment not found' using errcode='22023'; end if;
  if r.paid_at is not null then return r.id; end if;
  if r.status <> 'quoted' or r.total_minor <> p_amount_minor or r.currency <> p_currency
     or nullif(p_provider_transaction_id, '') is null then
    raise exception 'Buy & Ship payment mismatch' using errcode='22023'; end if;
  perform private.post_journal('buyship:' || r.id, 'buy_ship_payment',
    public.system_ledger_account('card_receipts', r.currency),
    public.system_ledger_account('buy_ship_held', r.currency), r.total_minor);
  update public.buy_ship_requests set status = 'paid', paid_at = now(),
    provider_transaction_id = p_provider_transaction_id where id = r.id;
  perform private.buy_ship_event(r.id, 'paid', null, r.user_id);
  return r.id;
end $$;
revoke all on function public.finalize_buy_ship_payment(text,text,bigint,text) from public, anon, authenticated;
grant execute on function public.finalize_buy_ship_payment(text,text,bigint,text) to service_role;

-- Pay from the customer's JMS wallet: one ledger transfer, refused on overdraft.
create or replace function public.pay_buy_ship_from_wallet(p_id uuid, p_user uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare r public.buy_ship_requests; v_account uuid; v_balance bigint;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into r from public.buy_ship_requests where id = p_id and user_id = p_user for update;
  if not found then raise exception 'Request not found' using errcode='22023'; end if;
  if r.paid_at is not null then return 'already_paid'; end if;
  if r.status <> 'quoted' then return 'not_payable'; end if;
  if r.quote_expires_at <= now() then return 'expired'; end if;
  if r.payment_reference is not null then return 'checkout_started'; end if;
  v_account := private.wallet_ledger_account(r.user_id, null, r.currency, 'balance');
  perform 1 from public.ledger_accounts where id = v_account for update;
  select coalesce(sum(amount_minor), 0) into v_balance from public.ledger_entries where account_id = v_account;
  if v_balance < r.total_minor then return 'insufficient_funds'; end if;
  perform private.post_journal('buyship:' || r.id, 'buy_ship_payment', v_account,
    public.system_ledger_account('buy_ship_held', r.currency), r.total_minor);
  update public.buy_ship_requests set status = 'paid', paid_at = now(), payment_provider = 'wallet',
    payment_reference = 'wallet:' || r.id where id = r.id;
  perform private.buy_ship_event(r.id, 'paid', 'Paid from JMS wallet', r.user_id);
  return 'paid';
end $$;
revoke all on function public.pay_buy_ship_from_wallet(uuid,uuid) from public, anon, authenticated;
grant execute on function public.pay_buy_ship_from_wallet(uuid,uuid) to service_role;

-- Staff move a paid request forward one step at a time.
create or replace function public.advance_buy_ship_request(
  p_id uuid, p_status text, p_note text, p_actor uuid,
  p_store_order_ref text default null, p_inbound_tracking text default null, p_shipment_id uuid default null
) returns void language plpgsql security definer set search_path = '' as $$
declare r public.buy_ship_requests; v_next text;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into r from public.buy_ship_requests where id = p_id for update;
  if not found then raise exception 'Request not found' using errcode='22023'; end if;
  v_next := case r.status when 'paid' then 'purchased' when 'purchased' then 'received_at_hub'
    when 'received_at_hub' then 'shipped' when 'shipped' then 'delivered' end;
  if v_next is null or v_next <> p_status then
    raise exception 'Next step from % is %', r.status, coalesce(v_next, 'none') using errcode='22023'; end if;
  if p_status = 'purchased' and nullif(trim(p_store_order_ref), '') is null then
    raise exception 'Enter the store order reference' using errcode='22023'; end if;
  update public.buy_ship_requests set status = p_status,
    store_order_ref = coalesce(nullif(trim(p_store_order_ref), ''), store_order_ref),
    inbound_tracking = coalesce(nullif(trim(p_inbound_tracking), ''), inbound_tracking),
    shipment_id = coalesce(p_shipment_id, shipment_id)
  where id = p_id;
  perform private.buy_ship_event(p_id, p_status, nullif(trim(p_note), ''), p_actor);
end $$;
revoke all on function public.advance_buy_ship_request(uuid,text,text,uuid,text,text,uuid) from public, anon, authenticated;
grant execute on function public.advance_buy_ship_request(uuid,text,text,uuid,text,text,uuid) to service_role;

-- Cancel before purchase. A paid request is refunded in full to the customer's JMS
-- wallet through the ledger (instant and auditable); a card refund is then a wallet
-- withdrawal handled by finance.
create or replace function public.cancel_buy_ship_request(p_id uuid, p_reason text, p_actor uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare r public.buy_ship_requests;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into r from public.buy_ship_requests where id = p_id for update;
  if not found then raise exception 'Request not found' using errcode='22023'; end if;
  if r.status = 'cancelled' then return 'already_cancelled'; end if;
  if r.status not in ('requested','quoted','paid') then return 'not_cancellable'; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Give a reason' using errcode='22023'; end if;
  if r.paid_at is not null then
    perform private.post_journal('buyship-refund:' || r.id, 'buy_ship_refund',
      public.system_ledger_account('buy_ship_held', r.currency),
      private.wallet_ledger_account(r.user_id, null, r.currency, 'balance'), r.total_minor);
  end if;
  update public.buy_ship_requests set status = 'cancelled', cancel_reason = trim(p_reason),
    refunded_at = case when r.paid_at is not null then now() end where id = p_id;
  perform private.buy_ship_event(p_id, 'cancelled', trim(p_reason), p_actor);
  return case when r.paid_at is not null then 'refunded_to_wallet' else 'cancelled' end;
end $$;
revoke all on function public.cancel_buy_ship_request(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.cancel_buy_ship_request(uuid,text,uuid) to service_role;
