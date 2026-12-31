-- Walk-in bookings: staff book a customer who is standing at the counter and has no JMS
-- account, from /admin/labels. Same rules as an online booking (active route, published
-- rate, screening, a tracking ID given once); only the payment differs, because staff take
-- it by hand in cash, by bank transfer or on a POS terminal.
--
-- Nothing existing is rewritten: columns are added, two "not null" rules are relaxed for
-- counter bookings only, and three lists of allowed values get longer.

-- ---------------------------------------------------------------------------------
-- Which ways of paying the counters accept. A super admin edits this in the settings;
-- until then it is a placeholder (docs/placeholders.md).
-- ---------------------------------------------------------------------------------
create table public.counter_payment_methods (
  method text primary key check (method in ('cash','transfer','pos')),
  is_enabled boolean not null default true,
  is_placeholder boolean not null default true,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
insert into public.counter_payment_methods(method) values ('cash'), ('transfer'), ('pos');
alter table public.counter_payment_methods enable row level security;
revoke all on public.counter_payment_methods from anon, authenticated;
grant select, update on public.counter_payment_methods to service_role;
create trigger counter_payment_methods_updated_at before update on public.counter_payment_methods
  for each row execute function private.set_updated_at();

insert into public.ledger_accounts(code, currency) values
  ('counter_cash_ngn','NGN'),     ('counter_cash_ghs','GHS'),
  ('counter_transfer_ngn','NGN'), ('counter_transfer_ghs','GHS'),
  ('counter_pos_ngn','NGN'),      ('counter_pos_ghs','GHS')
on conflict do nothing;

-- ---------------------------------------------------------------------------------
-- A walk-in has no account, so the booking keeps who served them and how to reach them.
-- ---------------------------------------------------------------------------------
alter table public.quotes
  alter column user_id drop not null,
  add column staff_id uuid references auth.users(id),
  add constraint quotes_has_owner check (user_id is not null or staff_id is not null);
create index quotes_staff on public.quotes(staff_id) where staff_id is not null;

alter table public.payments
  alter column user_id drop not null,
  add column collected_by uuid references auth.users(id),
  drop constraint payments_provider_check,
  add constraint payments_provider_check
    check (provider in ('paystack','flutterwave','wallet','credit','cash','transfer','pos')),
  add constraint payments_collected_at_counter
    check ((provider in ('cash','transfer','pos')) = (collected_by is not null)),
  add constraint payments_has_owner check (user_id is not null or collected_by is not null);
create index payments_collected_by on public.payments(collected_by, created_at desc) where collected_by is not null;

alter table public.shipments
  alter column sender_user_id drop not null,
  add column sender_phone text check (sender_phone ~ '^\+[1-9][0-9]{7,14}$'),
  add column sender_email text,
  drop constraint shipments_channel_check,
  add constraint shipments_channel_check check (channel in ('web','bulk','api','counter')),
  add constraint shipments_has_sender check (sender_user_id is not null or channel = 'counter');

alter table public.balance_charges
  alter column user_id drop not null,
  add column collected_by uuid references auth.users(id),
  drop constraint balance_charges_provider_check,
  add constraint balance_charges_provider_check
    check (provider in ('paystack','flutterwave','wallet','cash','transfer','pos'));

-- ---------------------------------------------------------------------------------
-- What staff write down when they take money: cash needs nothing more, a transfer or POS
-- payment needs its reference. Returns the reference to store.
-- ---------------------------------------------------------------------------------
create or replace function private.counter_receipt(p_method text, p_receipt text, p_fallback text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare v_receipt text := upper(regexp_replace(coalesce(p_receipt,''), '\s', '', 'g'));
begin
  if not exists (select 1 from public.counter_payment_methods where method = p_method and is_enabled) then
    raise exception 'Payment method is not accepted' using errcode='22023'; end if;
  if p_method = 'cash' then return p_fallback; end if;
  if length(v_receipt) not between 4 and 64 then
    raise exception 'Payment reference is required' using errcode='22023'; end if;
  return v_receipt;
end $$;
revoke all on function private.counter_receipt(text,text,text) from public, anon, authenticated;

-- Books one staff quote that has just been paid at the counter. Idempotent on the request:
-- a double click or a retry returns the shipment already booked.
create or replace function public.book_quote_at_counter(
  p_quote_id uuid, p_method text, p_receipt text, p_request_id uuid, p_staff uuid
) returns uuid language plpgsql security definer set search_path = '' as $$
declare q public.quotes; v_reference text := 'JMSCTR-' || p_request_id; v_receipt text; v_payment uuid; v_shipment uuid;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  if p_request_id is null or p_staff is null then raise exception 'Invalid booking request' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_reference, 0));
  select shipment_id into v_shipment from public.payments where reference = v_reference and collected_by = p_staff;
  if found then return v_shipment; end if;

  select * into q from public.quotes
    where id = p_quote_id and staff_id = p_staff and user_id is null and expires_at > now() for update;
  if not found then raise exception 'Quote expired or not found' using errcode='22023'; end if;
  v_receipt := private.counter_receipt(p_method, p_receipt, v_reference);

  perform private.post_journal('booking:' || v_reference, 'shipment_booking',
    public.system_ledger_account('counter_' || p_method, q.currency),
    public.system_ledger_account('shipping_revenue', q.currency), q.amount_minor);
  insert into public.payments(quote_id, collected_by, provider, reference, provider_transaction_id, amount_minor, currency)
    values (q.id, p_staff, p_method, v_reference, v_receipt, q.amount_minor, q.currency) returning id into v_payment;
  v_shipment := private.shipment_from_quote(q.id, 'counter', null);
  update public.shipments set sender_phone = q.booking_data->'pickupAddress'->>'phone',
    sender_email = nullif(q.booking_data->>'senderEmail','') where id = v_shipment;
  update public.payments set status = 'verified', verified_at = now(), shipment_id = v_shipment where id = v_payment;
  return v_shipment;
end $$;
revoke all on function public.book_quote_at_counter(uuid,text,text,uuid,uuid) from public, anon, authenticated;
grant execute on function public.book_quote_at_counter(uuid,text,text,uuid,uuid) to service_role;

-- A walk-in cannot pay a re-weigh balance online, so staff record it. Idempotent.
create or replace function public.collect_balance_at_counter(p_charge_id uuid, p_method text, p_receipt text, p_staff uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare c public.balance_charges; v_receipt text;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into c from public.balance_charges where id = p_charge_id for update;
  if not found or p_staff is null or c.status not in ('pending','paid') then return false; end if;
  if c.status = 'paid' then return true; end if;
  v_receipt := private.counter_receipt(p_method, p_receipt, c.reference);
  perform private.post_journal('balance:' || c.id, 'counter_balance',
    public.system_ledger_account('counter_' || p_method, c.currency),
    public.system_ledger_account('shipping_revenue', c.currency), c.amount_minor);
  update public.balance_charges set status = 'paid', provider = p_method, provider_transaction_id = v_receipt,
    collected_by = p_staff, paid_at = now(), updated_at = now() where id = c.id;
  return true;
end $$;
revoke all on function public.collect_balance_at_counter(uuid,text,text,uuid) from public, anon, authenticated;
grant execute on function public.collect_balance_at_counter(uuid,text,text,uuid) to service_role;

-- ---------------------------------------------------------------------------------
-- Two existing functions, unchanged except that they now know counter payments.
-- ---------------------------------------------------------------------------------
-- A lighter parcel paid at the counter opens a refund for finance, like a card payment.
create or replace function public.settle_measurement(p_measurement_id uuid, p_actor uuid)
returns table(kind text, amount_minor bigint, record_id uuid)
language plpgsql security definer set search_path = '' as $$
declare m public.shipment_measurements; s public.shipments; pay public.payments; v_net bigint; v_delta bigint; v_id uuid;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into m from public.shipment_measurements where id = p_measurement_id;
  if not found then raise exception 'Measurement not found' using errcode='22023'; end if;
  select * into s from public.shipments where id = m.shipment_id for update;
  select * into pay from public.payments where shipment_id = s.id;
  update public.balance_charges set status = 'cancelled', updated_at = now()
    where shipment_id = s.id and status = 'pending';
  if pay.id is not null then
    update public.refunds set status = 'cancelled', updated_at = now()
      where payment_id = pay.id and measurement_id is not null and status = 'requested';
  end if;
  v_net := public.shipment_net_paid(s.id);
  v_delta := m.new_amount_minor - v_net;
  if v_delta > 0 then
    insert into public.balance_charges(shipment_id, measurement_id, user_id, reference, amount_minor, currency)
      values (s.id, m.id, s.sender_user_id, 'JMSADJ-' || gen_random_uuid(), v_delta, m.currency)
      returning id into v_id;
    return query select 'charge'::text, v_delta, v_id;
  elsif v_delta < 0 then
    if pay.id is null or pay.provider not in ('paystack','flutterwave','cash','transfer','pos') then
      return query select 'manual'::text, -v_delta, null::uuid; return; end if;
    insert into public.refunds(payment_id, measurement_id, reference, amount_minor, currency, reason, requested_by)
      values (pay.id, m.id, 'JMSREF-' || gen_random_uuid(), -v_delta, m.currency,
              'Re-weighed at the hub: ' || m.reason, p_actor)
      returning id into v_id;
    return query select 'refund'::text, -v_delta, v_id;
  else
    return query select 'none'::text, 0::bigint, null::uuid;
  end if;
end $$;

-- Finishing a refund also reverses the ledger when the money was taken at the counter.
create or replace function public.complete_refund(p_refund_id uuid, p_provider_refund_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.refunds; v_total bigint; v_amount bigint; v_provider text;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into r from public.refunds where id = p_refund_id for update;
  if not found or r.status = 'completed' then return; end if;
  if r.status not in ('processing','requested') then raise exception 'Refund is not in progress' using errcode='22023'; end if;
  update public.refunds set status = 'completed', updated_at = now(),
    provider_refund_id = coalesce(nullif(p_provider_refund_id, ''), provider_refund_id) where id = r.id;
  select coalesce(sum(amount_minor), 0) into v_total from public.refunds where payment_id = r.payment_id and status = 'completed';
  select amount_minor, provider into v_amount, v_provider from public.payments where id = r.payment_id;
  -- Money handed back at the counter leaves the same ledger account it came into.
  if v_provider in ('cash','transfer','pos') then
    perform private.post_journal('refund:' || r.id, 'counter_refund',
      public.system_ledger_account('shipping_revenue', r.currency),
      public.system_ledger_account('counter_' || v_provider, r.currency), r.amount_minor);
  end if;
  if v_total >= v_amount then update public.payments set status = 'refunded', updated_at = now() where id = r.payment_id; end if;
  if r.claim_id is not null then
    update public.claims set status = 'paid', updated_at = now() where id = r.claim_id and status = 'approved';
  end if;
end $$;
