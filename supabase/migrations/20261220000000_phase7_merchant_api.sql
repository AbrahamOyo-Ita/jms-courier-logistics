-- Phase 7: merchant portal and public API.
--
-- Money stays in integer minor units with a currency (A5 rule 6); wallet and credit
-- balances are sums of ledger entries (rule 7); every booking still needs an active
-- route and a published rate card (rule 1) and screening (rule 10), enforced by the
-- server before these functions run. Writes go through the service role from server
-- actions and the API; clients only read their own rows.

-- ---------------------------------------------------------------------------------
-- Shipments: merchant order reference, booking channel and bulk batch
-- ---------------------------------------------------------------------------------
alter table public.shipments
  add column if not exists client_reference text check (length(client_reference) <= 64),
  add column if not exists channel text not null default 'web' check (channel in ('web','bulk','api')),
  add column if not exists batch_id uuid;
create index if not exists shipments_org_created on public.shipments(organization_id, created_at desc)
  where organization_id is not null;
create index if not exists shipments_org_reference on public.shipments(organization_id, client_reference)
  where client_reference is not null;

-- ---------------------------------------------------------------------------------
-- Address book: personal (user_id only) or shared by a business (organization_id).
-- ---------------------------------------------------------------------------------
alter table public.addresses add column if not exists organization_id uuid references public.organizations(id) on delete cascade;
alter table public.addresses add column if not exists email text check (length(email) <= 320);
create index if not exists addresses_org on public.addresses(organization_id) where organization_id is not null;
drop index if exists public.addresses_one_default;
create unique index addresses_one_default on public.addresses(user_id) where is_default and organization_id is null;
drop policy if exists "own addresses" on public.addresses;
create policy "own addresses" on public.addresses for all to authenticated
  using (user_id = auth.uid() and organization_id is null)
  with check (user_id = auth.uid() and organization_id is null);
create policy "business address book" on public.addresses for select to authenticated
  using (organization_id is not null and private.is_org_member(organization_id));

-- ---------------------------------------------------------------------------------
-- Merchant permissions (A7). Owners hold every permission.
-- ---------------------------------------------------------------------------------
create or replace function private.has_org_permission(org uuid, perm text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m join public.organizations o on o.id = m.organization_id
    where m.organization_id = org and m.user_id = auth.uid() and o.kind = 'merchant'
      and (m.role = 'merchant_owner' or perm = any(m.permissions))
  );
$$;

-- ---------------------------------------------------------------------------------
-- System ledger accounts used by merchant flows
-- ---------------------------------------------------------------------------------
insert into public.ledger_accounts(code, currency) values
  ('card_receipts_ngn','NGN'), ('card_receipts_ghs','GHS'),
  ('shipping_revenue_ngn','NGN'), ('shipping_revenue_ghs','GHS')
on conflict do nothing;

-- ---------------------------------------------------------------------------------
-- Wallet top-ups (Paystack / Flutterwave checkout → wallet balance)
-- ---------------------------------------------------------------------------------
create table public.wallet_topups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id),
  organization_id uuid references public.organizations(id),
  requested_by uuid not null references auth.users(id),
  provider text not null check (provider in ('paystack','flutterwave')),
  reference text not null unique check (reference ~ '^JMSTOP-[0-9a-f-]{36}$'),
  amount_minor bigint not null check (amount_minor between 100 and 100000000000),
  currency text not null check (currency in ('NGN','GHS')),
  status text not null default 'pending' check (status in ('pending','verified','failed')),
  checkout_url text,
  provider_transaction_id text,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  check ((user_id is null) <> (organization_id is null))
);
create index wallet_topups_org on public.wallet_topups(organization_id, created_at desc);
alter table public.wallet_topups enable row level security;
revoke all on public.wallet_topups from anon, authenticated;
grant select on public.wallet_topups to authenticated;
create policy "own topups" on public.wallet_topups for select to authenticated using (
  user_id = auth.uid() or (organization_id is not null and private.has_org_permission(organization_id, 'view_billing')));

create or replace function public.finalize_wallet_topup(
  p_reference text, p_provider_transaction_id text, p_amount_minor bigint, p_currency text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare t public.wallet_topups;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into t from public.wallet_topups where reference = p_reference for update;
  if not found then raise exception 'Top-up not found' using errcode='22023'; end if;
  if t.status = 'verified' then return t.id; end if;
  if t.amount_minor <> p_amount_minor or t.currency <> p_currency or nullif(p_provider_transaction_id,'') is null then
    raise exception 'Top-up mismatch' using errcode='22023'; end if;
  perform private.post_journal('topup:' || t.id, 'wallet_topup',
    public.system_ledger_account('card_receipts', t.currency),
    private.wallet_ledger_account(t.user_id, t.organization_id, t.currency, 'balance'), t.amount_minor);
  update public.wallet_topups set status = 'verified', verified_at = now(),
    provider_transaction_id = p_provider_transaction_id where id = t.id;
  return t.id;
end $$;
revoke all on function public.finalize_wallet_topup(text,text,bigint,text) from public, anon, authenticated;
grant execute on function public.finalize_wallet_topup(text,text,bigint,text) to service_role;

-- ---------------------------------------------------------------------------------
-- One place that turns a locked quote into a shipment (used by account and batch
-- bookings). Same steps as finalize_verified_payment: immutable tracking ID, parcels,
-- items and invoice.
-- ---------------------------------------------------------------------------------
create or replace function private.shipment_from_quote(p_quote_id uuid, p_channel text, p_batch_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare q public.quotes; r public.routes; v_id uuid; v_tracking text; v_number bigint;
  v_parcel jsonb; v_item jsonb; v_parcel_id uuid;
begin
  select * into q from public.quotes where id = p_quote_id;
  select * into r from public.routes where id = q.route_id;
  if not found or not r.is_active then raise exception 'Route is closed' using errcode='22023'; end if;
  if exists (select 1 from public.shipments where quote_id = q.id) then
    raise exception 'Quote already booked' using errcode='22023'; end if;
  v_number := nextval('public.tracking_number_seq');
  if v_number > 999999 then raise exception 'Tracking sequence exhausted' using errcode='22023'; end if;
  v_tracking := 'JMS-' || (select country_code from public.cities where id = r.origin_city_id)
    || '-' || (select country_code from public.cities where id = r.destination_city_id)
    || '-' || lpad(v_number::text, 6, '0');
  insert into public.shipments(tracking_id, sender_user_id, organization_id, receiver_phone, receiver_email,
    origin_city_id, destination_city_id, route_id, quote_id, pickup_address, delivery_address,
    receiver_name, paid_amount_minor, paid_currency, eta, client_reference, channel, batch_id)
  values (v_tracking, q.user_id, q.organization_id, q.booking_data->>'receiverPhone',
    nullif(q.booking_data->>'receiverEmail',''), r.origin_city_id, r.destination_city_id, r.id, q.id,
    q.booking_data->'pickupAddress', q.booking_data->'deliveryAddress', q.booking_data->>'receiverName',
    q.amount_minor, q.currency, now() + make_interval(days => r.transit_days_max),
    nullif(q.booking_data->>'reference',''), p_channel, p_batch_id)
  returning id into v_id;
  for v_parcel in select value from jsonb_array_elements(q.booking_data->'parcels') loop
    insert into public.shipment_parcels(shipment_id, quantity, actual_grams, length_mm, width_mm, height_mm)
      values (v_id, (v_parcel->>'quantity')::int, (v_parcel->>'actualGrams')::int,
        (v_parcel->>'lengthMm')::int, (v_parcel->>'widthMm')::int, (v_parcel->>'heightMm')::int)
      returning id into v_parcel_id;
    for v_item in select value from jsonb_array_elements(v_parcel->'items') loop
      insert into public.shipment_items(parcel_id, description, category, quantity, declared_value_minor, hs_code, origin_country)
        values (v_parcel_id, v_item->>'description', v_item->>'category', (v_item->>'quantity')::int,
          (v_item->>'declaredValueMinor')::bigint, v_item->>'hsCode', v_item->>'originCountry');
    end loop;
  end loop;
  insert into public.invoices(shipment_id, invoice_number, currency, subtotal_minor, total_minor)
    values (v_id, 'INV-' || v_tracking, q.currency, q.amount_minor, q.amount_minor);
  return v_id;
end $$;
revoke all on function private.shipment_from_quote(uuid,text,uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------
-- Post-paid credit: monthly invoices for approved merchants
-- ---------------------------------------------------------------------------------
create table public.credit_invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  number text not null unique,
  period_start date not null,
  period_end date not null,
  currency text not null check (currency in ('NGN','GHS')),
  total_minor bigint not null check (total_minor > 0),
  status text not null default 'issued' check (status in ('issued','paid','void')),
  issued_at timestamptz not null default now(),
  due_at timestamptz not null,
  paid_at timestamptz,
  payment_reference text unique,
  provider text check (provider in ('paystack','flutterwave','wallet')),
  checkout_url text,
  unique (organization_id, currency, period_start)
);
alter table public.credit_invoices enable row level security;
revoke all on public.credit_invoices from anon, authenticated;
grant select on public.credit_invoices to authenticated;
create policy "billing reads credit invoices" on public.credit_invoices for select to authenticated using (
  private.has_org_permission(organization_id, 'view_billing') or private.is_staff());
alter table public.payments add column if not exists credit_invoice_id uuid references public.credit_invoices(id);
create index if not exists payments_credit_uninvoiced on public.payments(verified_at)
  where provider = 'credit' and credit_invoice_id is null;

-- Credit used = minus the balance of the org's 'credit' ledger account.
create or replace function private.credit_used(p_org uuid, p_currency text)
returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce(-sum(e.amount_minor), 0)::bigint from public.ledger_entries e
    join public.ledger_accounts a on a.id = e.account_id and a.code = 'credit'
    join public.wallets w on w.id = a.wallet_id
  where w.organization_id = p_org and w.currency = p_currency;
$$;

-- ---------------------------------------------------------------------------------
-- Book quotes from the business wallet or credit line. One journal for the whole set,
-- idempotent on the reference (a retried API call or double-click books once).
-- ---------------------------------------------------------------------------------
create or replace function public.book_quotes_on_account(
  p_quote_ids uuid[], p_method text, p_reference text, p_org uuid, p_channel text, p_batch_id uuid
) returns table(quote_id uuid, shipment_id uuid) language plpgsql security definer set search_path = '' as $$
declare v_currency text; v_total bigint := 0; v_count int; v_debit uuid; v_limit bigint; v_used bigint;
  v_wallet uuid; q public.quotes; v_payment uuid; v_shipment uuid; n int := 0;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  if p_method not in ('wallet','credit') or p_channel not in ('web','bulk','api')
     or coalesce(array_length(p_quote_ids,1),0) = 0 or nullif(p_reference,'') is null then
    raise exception 'Invalid booking request' using errcode='22023'; end if;
  -- Idempotent replay.
  if exists (select 1 from public.ledger_transactions where reference = 'booking:' || p_reference) then
    return query select p.quote_id, p.shipment_id from public.payments p where p.reference like p_reference || ':%';
    return;
  end if;
  if not exists (select 1 from public.organizations where id = p_org and kind = 'merchant' and status = 'approved') then
    raise exception 'Business account is not approved' using errcode='42501'; end if;
  select count(*), min(currency), sum(amount_minor) into v_count, v_currency, v_total
    from public.quotes where id = any(p_quote_ids) and organization_id = p_org and expires_at > now();
  if v_count <> array_length(p_quote_ids,1) then raise exception 'Quote expired or not found' using errcode='22023'; end if;
  if exists (select 1 from public.quotes where id = any(p_quote_ids) and currency <> v_currency) then
    raise exception 'All shipments in one payment must use one currency' using errcode='22023'; end if;
  perform private.wallet_ledger_account(null, p_org, v_currency, 'balance');
  select id into v_wallet from public.wallets where organization_id = p_org and currency = v_currency for update;
  if p_method = 'wallet' then
    v_debit := private.wallet_ledger_account(null, p_org, v_currency, 'balance');
    if coalesce((select sum(amount_minor) from public.ledger_entries where account_id = v_debit), 0) < v_total then
      raise exception 'Insufficient wallet balance' using errcode='P0001'; end if;
  else
    select limit_minor into v_limit from public.credit_limits where organization_id = p_org and currency = v_currency;
    v_used := private.credit_used(p_org, v_currency);
    if coalesce(v_limit, 0) = 0 or v_used + v_total > v_limit then
      raise exception 'Credit limit exceeded' using errcode='P0001'; end if;
    v_debit := private.wallet_ledger_account(null, p_org, v_currency, 'credit');
  end if;
  perform private.post_journal('booking:' || p_reference, 'shipment_booking', v_debit,
    public.system_ledger_account('shipping_revenue', v_currency), v_total);
  for q in select * from public.quotes where id = any(p_quote_ids) order by created_at, id loop
    n := n + 1;
    insert into public.payments(quote_id, user_id, provider, reference, amount_minor, currency)
      values (q.id, q.user_id, p_method, p_reference || ':' || n, q.amount_minor, q.currency) returning id into v_payment;
    v_shipment := private.shipment_from_quote(q.id, p_channel, p_batch_id);
    update public.payments set status = 'verified', verified_at = now(), shipment_id = v_shipment,
      provider_transaction_id = p_reference || ':' || n where id = v_payment;
    quote_id := q.id; shipment_id := v_shipment; return next;
  end loop;
end $$;
revoke all on function public.book_quotes_on_account(uuid[],text,text,uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.book_quotes_on_account(uuid[],text,text,uuid,text,uuid) to service_role;

-- Cancel before collection. Wallet and credit bookings are refunded to the same account
-- at once; card bookings open a refund request for finance (four-eyes approval).
create or replace function public.cancel_account_shipment(p_shipment_id uuid, p_reason text, p_actor uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare s public.shipments; p public.payments; v_event uuid; v_account uuid; v_invoice text;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into s from public.shipments where id = p_shipment_id for update;
  if not found then raise exception 'Shipment not found' using errcode='22023'; end if;
  if s.status = 'cancelled' then return 'already_cancelled'; end if;
  if s.status <> 'booked' then raise exception 'Shipment cannot be cancelled after collection' using errcode='22023'; end if;
  perform set_config('jms.tracking_write','on',true);
  insert into public.tracking_events(shipment_id, status, note, actor_id)
    values (s.id, 'cancelled', left(coalesce(nullif(trim(p_reason),''),'Cancelled by the sender'),1000), p_actor)
    returning id into v_event;
  update public.shipments set status = 'cancelled' where id = s.id;
  perform set_config('jms.tracking_write','off',true);
  update public.delivery_jobs set status = 'cancelled', updated_at = now()
    where shipment_id = s.id and status in ('open','assigned','in_progress');
  select * into p from public.payments where shipment_id = s.id and status = 'verified' for update;
  if not found then return 'no_payment'; end if;
  if p.provider in ('wallet','credit') then
    select status into v_invoice from public.credit_invoices where id = p.credit_invoice_id;
    -- Uninvoiced credit goes back to the credit line; anything already billed or paid
    -- from the wallet goes back to the wallet balance.
    v_account := private.wallet_ledger_account(null, s.organization_id, p.currency,
      case when p.provider = 'credit' and p.credit_invoice_id is null then 'credit' else 'balance' end);
    perform private.post_journal('cancel:' || p.id, 'shipment_cancellation',
      public.system_ledger_account('shipping_revenue', p.currency), v_account, p.amount_minor);
    update public.payments set status = 'refunded' where id = p.id;
    return 'refunded_to_account';
  end if;
  insert into public.refunds(payment_id, reference, amount_minor, currency, reason, requested_by)
    values (p.id, 'JMSREF-' || gen_random_uuid(), p.amount_minor, p.currency,
      'Cancelled before collection: ' || left(coalesce(nullif(trim(p_reason),''),'sender request'),900), p_actor)
    on conflict do nothing;
  return 'refund_requested';
end $$;
revoke all on function public.cancel_account_shipment(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.cancel_account_shipment(uuid,text,uuid) to service_role;

-- Monthly credit invoices for one calendar month (run by the cron route on the 1st).
create or replace function public.issue_credit_invoices(p_period_start date)
returns int language plpgsql security definer set search_path = '' as $$
declare g record; v_id uuid; v_count int := 0; v_end date := (p_period_start + interval '1 month')::date;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  if extract(day from p_period_start) <> 1 then raise exception 'Period must start on the 1st' using errcode='22023'; end if;
  for g in
    select s.organization_id, p.currency, sum(p.amount_minor)::bigint as total
    from public.payments p join public.shipments s on s.id = p.shipment_id
    where p.provider = 'credit' and p.status = 'verified' and p.credit_invoice_id is null
      and p.verified_at >= p_period_start and p.verified_at < v_end
    group by s.organization_id, p.currency
  loop
    insert into public.credit_invoices(organization_id, number, period_start, period_end, currency, total_minor, due_at)
      values (g.organization_id, 'CINV-' || to_char(p_period_start,'YYYYMM') || '-' || upper(substr(md5(g.organization_id::text || g.currency),1,6)),
        p_period_start, (v_end - 1), g.currency, g.total, v_end + interval '14 days')
      on conflict (organization_id, currency, period_start) do nothing
      returning id into v_id;
    if v_id is not null then
      update public.payments p set credit_invoice_id = v_id
        from public.shipments s where s.id = p.shipment_id and s.organization_id = g.organization_id
          and p.provider = 'credit' and p.status = 'verified' and p.currency = g.currency
          and p.credit_invoice_id is null and p.verified_at >= p_period_start and p.verified_at < v_end;
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end $$;
revoke all on function public.issue_credit_invoices(date) from public, anon, authenticated;
grant execute on function public.issue_credit_invoices(date) to service_role;

-- Settling an invoice moves money into the credit account (wallet or card receipt).
create or replace function public.settle_credit_invoice(
  p_invoice_id uuid, p_method text, p_provider_transaction_id text, p_amount_minor bigint, p_currency text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare i public.credit_invoices; v_source uuid;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into i from public.credit_invoices where id = p_invoice_id for update;
  if not found then raise exception 'Invoice not found' using errcode='22023'; end if;
  if i.status = 'paid' then return i.id; end if;
  if i.status <> 'issued' or i.total_minor <> p_amount_minor or i.currency <> p_currency then
    raise exception 'Invoice mismatch' using errcode='22023'; end if;
  if p_method = 'wallet' then
    v_source := private.wallet_ledger_account(null, i.organization_id, i.currency, 'balance');
    perform 1 from public.wallets where organization_id = i.organization_id and currency = i.currency for update;
    if coalesce((select sum(amount_minor) from public.ledger_entries where account_id = v_source), 0) < i.total_minor then
      raise exception 'Insufficient wallet balance' using errcode='P0001'; end if;
  elsif p_method in ('paystack','flutterwave') then
    if nullif(p_provider_transaction_id,'') is null then raise exception 'Missing provider transaction' using errcode='22023'; end if;
    v_source := public.system_ledger_account('card_receipts', i.currency);
  else raise exception 'Invalid method' using errcode='22023'; end if;
  perform private.post_journal('credit-invoice:' || i.id, 'credit_invoice_payment', v_source,
    private.wallet_ledger_account(null, i.organization_id, i.currency, 'credit'), i.total_minor);
  update public.credit_invoices set status = 'paid', paid_at = now(), provider = p_method where id = i.id;
  return i.id;
end $$;
revoke all on function public.settle_credit_invoice(uuid,text,text,bigint,text) from public, anon, authenticated;
grant execute on function public.settle_credit_invoice(uuid,text,text,bigint,text) to service_role;

-- ---------------------------------------------------------------------------------
-- Bulk booking batches (price preview for all rows, pay once)
-- ---------------------------------------------------------------------------------
create table public.booking_batches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  created_by uuid not null references auth.users(id),
  file_name text check (length(file_name) <= 200),
  status text not null default 'awaiting_payment' check (status in ('awaiting_payment','paid','failed','expired')),
  payment_method text not null check (payment_method in ('card','wallet','credit')),
  provider text check (provider in ('paystack','flutterwave')),
  reference text not null unique,
  checkout_url text,
  currency text not null check (currency in ('NGN','GHS')),
  total_minor bigint not null check (total_minor > 0),
  row_count int not null check (row_count between 1 and 500),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index booking_batches_org on public.booking_batches(organization_id, created_at desc);
create table public.booking_batch_rows (
  batch_id uuid not null references public.booking_batches(id) on delete cascade,
  row_no int not null,
  quote_id uuid not null unique references public.quotes(id),
  amount_minor bigint not null check (amount_minor > 0),
  shipment_id uuid references public.shipments(id),
  primary key (batch_id, row_no)
);
alter table public.shipments add constraint shipments_batch_fk foreign key (batch_id) references public.booking_batches(id);
alter table public.booking_batches enable row level security;
alter table public.booking_batch_rows enable row level security;
revoke all on public.booking_batches, public.booking_batch_rows from anon, authenticated;
grant select on public.booking_batches, public.booking_batch_rows to authenticated;
create policy "members read batches" on public.booking_batches for select to authenticated
  using (private.is_org_member(organization_id));
create policy "members read batch rows" on public.booking_batch_rows for select to authenticated
  using (exists (select 1 from public.booking_batches b where b.id = batch_id));

-- A verified card payment for a whole batch books every row once.
create or replace function public.finalize_batch_payment(
  p_reference text, p_provider_transaction_id text, p_amount_minor bigint, p_currency text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare b public.booking_batches; r public.booking_batch_rows; q public.quotes; v_payment uuid; v_shipment uuid;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into b from public.booking_batches where reference = p_reference for update;
  if not found then raise exception 'Batch not found' using errcode='22023'; end if;
  if b.status = 'paid' then return b.id; end if;
  if b.payment_method <> 'card' or b.total_minor <> p_amount_minor or b.currency <> p_currency
     or nullif(p_provider_transaction_id,'') is null then
    raise exception 'Batch payment mismatch' using errcode='22023'; end if;
  for r in select * from public.booking_batch_rows where batch_id = b.id order by row_no loop
    select * into q from public.quotes where id = r.quote_id;
    insert into public.payments(quote_id, user_id, provider, reference, amount_minor, currency)
      values (q.id, q.user_id, b.provider, b.reference || '-' || r.row_no, q.amount_minor, q.currency)
      returning id into v_payment;
    v_shipment := private.shipment_from_quote(q.id, 'bulk', b.id);
    update public.payments set status = 'verified', verified_at = now(), shipment_id = v_shipment,
      provider_transaction_id = p_provider_transaction_id || '#' || r.row_no where id = v_payment;
    update public.booking_batch_rows set shipment_id = v_shipment where batch_id = b.id and row_no = r.row_no;
  end loop;
  update public.booking_batches set status = 'paid', paid_at = now() where id = b.id;
  return b.id;
end $$;
revoke all on function public.finalize_batch_payment(text,text,bigint,text) from public, anon, authenticated;
grant execute on function public.finalize_batch_payment(text,text,bigint,text) to service_role;

-- ---------------------------------------------------------------------------------
-- Business team invitations with permissions
-- ---------------------------------------------------------------------------------
create table public.merchant_team_invites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (length(email) between 5 and 320),
  permissions text[] not null default '{}' check (permissions <@ array['create_shipments','view_billing','manage_team','manage_api']),
  token_hash text not null unique,
  invited_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index merchant_team_invites_org on public.merchant_team_invites(organization_id, created_at desc);
alter table public.merchant_team_invites enable row level security;
revoke all on public.merchant_team_invites from anon, authenticated;
alter table public.organization_members add constraint organization_members_permissions_check
  check (permissions <@ array['create_shipments','view_billing','manage_team','manage_api']);

-- ---------------------------------------------------------------------------------
-- Public API: keys, idempotency, rate limits, request logs, quotes and sandbox
-- ---------------------------------------------------------------------------------
create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  mode text not null check (mode in ('test','live')),
  prefix text not null check (length(prefix) between 8 and 24),
  key_hash text not null unique,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index api_keys_org on public.api_keys(organization_id, created_at desc);

create table public.api_idempotency (
  key_id uuid not null references public.api_keys(id) on delete cascade,
  idem_key text not null check (length(idem_key) between 1 and 255),
  method text not null,
  path text not null,
  request_hash text not null,
  status int,
  response jsonb,
  created_at timestamptz not null default now(),
  primary key (key_id, idem_key)
);

create table public.api_request_logs (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  key_id uuid references public.api_keys(id) on delete set null,
  mode text not null check (mode in ('test','live')),
  method text not null,
  path text not null check (length(path) <= 300),
  status int not null,
  duration_ms int not null,
  request_id text not null,
  error_code text,
  ip text check (length(ip) <= 64),
  created_at timestamptz not null default now()
);
create index api_request_logs_org on public.api_request_logs(organization_id, created_at desc);

create table public.api_rate_counters (
  key_id uuid not null references public.api_keys(id) on delete cascade,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (key_id, window_start)
);
-- Fixed window counter. Returns the hits in the current window after this one.
create or replace function public.api_rate_hit(p_key_id uuid, p_window_seconds int)
returns int language plpgsql security definer set search_path = '' as $$
declare v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits int;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  insert into public.api_rate_counters(key_id, window_start, hits) values (p_key_id, v_window, 1)
    on conflict (key_id, window_start) do update set hits = public.api_rate_counters.hits + 1
    returning hits into v_hits;
  delete from public.api_rate_counters where key_id = p_key_id and window_start < v_window - interval '1 hour';
  return v_hits;
end $$;
revoke all on function public.api_rate_hit(uuid,int) from public, anon, authenticated;
grant execute on function public.api_rate_hit(uuid,int) to service_role;

create table public.api_quotes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  mode text not null check (mode in ('test','live')),
  request jsonb not null,
  options jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

-- Sandbox shipments: test keys never create real shipments, charges or pickups.
create table public.api_sandbox_shipments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  tracking_id text not null unique check (tracking_id ~ '^JMS-[A-Z]{2}-[A-Z]{2}-9[0-9]{5}$'),
  status text not null default 'booked' check (status in ('booked','cancelled')),
  tier text not null,
  client_reference text check (length(client_reference) <= 64),
  origin_city_id text not null,
  destination_city_id text not null,
  total_minor bigint not null check (total_minor > 0),
  currency text not null check (currency in ('NGN','GHS')),
  request jsonb not null,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz
);
create index api_sandbox_org on public.api_sandbox_shipments(organization_id, created_at desc);
create sequence public.api_sandbox_seq;

-- ---------------------------------------------------------------------------------
-- Webhooks
-- ---------------------------------------------------------------------------------
create table public.webhook_endpoints (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  url text not null check (url ~ '^https://' and length(url) <= 500),
  events text[] not null check (cardinality(events) > 0 and events <@ array['shipment.booked',
    'shipment.status_updated','shipment.exception','shipment.delivered','shipment.returned','shipment.cancelled']),
  mode text not null check (mode in ('test','live')),
  secret text not null,
  is_active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index webhook_endpoints_org on public.webhook_endpoints(organization_id) where deleted_at is null;

create table public.webhook_deliveries (
  id uuid primary key default gen_random_uuid(),
  endpoint_id uuid not null references public.webhook_endpoints(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id text not null,
  event_type text not null,
  mode text not null check (mode in ('test','live')),
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending','succeeded','failed')),
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_attempt_at timestamptz,
  last_status int,
  last_error text check (length(last_error) <= 500),
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  unique (endpoint_id, event_id)
);
create index webhook_deliveries_due on public.webhook_deliveries(next_attempt_at) where status = 'pending';
create index webhook_deliveries_org on public.webhook_deliveries(organization_id, created_at desc);

create or replace function private.webhook_event_type(p_status text) returns text
language sql immutable set search_path = '' as $$
  select case
    when p_status = 'booked' then 'shipment.booked'
    when p_status = 'delivered' then 'shipment.delivered'
    when p_status = 'returned_to_sender' then 'shipment.returned'
    when p_status = 'cancelled' then 'shipment.cancelled'
    when p_status in ('on_hold','customs_hold','delivery_attempted','address_issue','damaged') then 'shipment.exception'
    else 'shipment.status_updated' end;
$$;

-- Every tracking event on a business shipment fans out to its live endpoints.
create or replace function private.queue_webhooks() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s public.shipments; v_type text; e public.webhook_endpoints;
begin
  select * into s from public.shipments where id = new.shipment_id;
  if s.organization_id is null then return new; end if;
  v_type := private.webhook_event_type(new.status);
  for e in select * from public.webhook_endpoints where organization_id = s.organization_id
    and mode = 'live' and is_active and deleted_at is null and v_type = any(events) loop
    insert into public.webhook_deliveries(endpoint_id, organization_id, event_id, event_type, mode, payload)
      values (e.id, s.organization_id, 'whevt_' || replace(new.id::text,'-',''), v_type, 'live',
        jsonb_build_object('trackingId', s.tracking_id, 'reference', s.client_reference,
          'event', jsonb_build_object('id', 'evt_' || replace(new.id::text,'-',''), 'status', new.status,
            'city', new.city, 'countryCode', new.country_code, 'reason', new.note,
            'occurredAt', new.occurred_at)))
      on conflict do nothing;
  end loop;
  return new;
end $$;
create trigger queue_webhooks after insert on public.tracking_events
  for each row execute function private.queue_webhooks();

-- API tables are service-role only; the portal reads them through server code that
-- checks the member's manage_api permission.
do $$ declare t text; begin
  foreach t in array array['api_keys','api_idempotency','api_request_logs','api_rate_counters','api_quotes',
    'api_sandbox_shipments','webhook_endpoints','webhook_deliveries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------------
-- Merchant analytics (members only)
-- ---------------------------------------------------------------------------------
create or replace function public.merchant_monthly_stats(p_org uuid, p_months int default 12)
returns table(month date, currency text, shipments bigint, spend_minor bigint, delivered bigint, on_time bigint)
language sql stable security definer set search_path = '' as $$
  select date_trunc('month', s.created_at)::date, coalesce(s.paid_currency, 'NGN'),
    count(*), coalesce(sum(s.paid_amount_minor) filter (where s.status <> 'cancelled'), 0)::bigint,
    count(*) filter (where s.status = 'delivered'),
    count(*) filter (where s.status = 'delivered' and s.eta is not null and exists (
      select 1 from public.tracking_events t where t.shipment_id = s.id and t.status = 'delivered'
        and t.occurred_at <= s.eta))
  from public.shipments s
  where s.organization_id = p_org and private.is_org_member(p_org)
    and s.created_at >= date_trunc('month', now()) - make_interval(months => greatest(1, least(p_months, 36)) - 1)
  group by 1, 2 order by 1;
$$;
revoke all on function public.merchant_monthly_stats(uuid,int) from public, anon;
grant execute on function public.merchant_monthly_stats(uuid,int) to authenticated;

create or replace function public.merchant_top_routes(p_org uuid, p_months int default 12)
returns table(origin_city_id text, destination_city_id text, shipments bigint, spend_minor bigint, currency text)
language sql stable security definer set search_path = '' as $$
  select s.origin_city_id, s.destination_city_id, count(*),
    coalesce(sum(s.paid_amount_minor), 0)::bigint, coalesce(s.paid_currency, 'NGN')
  from public.shipments s
  where s.organization_id = p_org and private.is_org_member(p_org) and s.status <> 'cancelled'
    and s.created_at >= date_trunc('month', now()) - make_interval(months => greatest(1, least(p_months, 36)) - 1)
  group by 1, 2, 5 order by 3 desc limit 10;
$$;
revoke all on function public.merchant_top_routes(uuid,int) from public, anon;
grant execute on function public.merchant_top_routes(uuid,int) to authenticated;

-- Wallet balance and credit used per currency, summed in the database.
create or replace function public.org_account_balances(p_org uuid)
returns table(currency text, balance_minor bigint, credit_used_minor bigint)
language sql stable security definer set search_path = '' as $$
  select w.currency,
    coalesce(sum(e.amount_minor) filter (where a.code = 'balance'), 0)::bigint,
    coalesce(-sum(e.amount_minor) filter (where a.code = 'credit'), 0)::bigint
  from public.wallets w
  left join public.ledger_accounts a on a.wallet_id = w.id
  left join public.ledger_entries e on e.account_id = a.id
  where w.organization_id = p_org
    and (auth.role() = 'service_role' or private.has_org_permission(p_org, 'view_billing'))
  group by w.currency;
$$;
revoke all on function public.org_account_balances(uuid) from public, anon;
grant execute on function public.org_account_balances(uuid) to authenticated, service_role;
