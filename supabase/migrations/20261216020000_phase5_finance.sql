-- Phase 5 completion: charge adjustments after hub measurement, refunds through the
-- provider, wallets on the double-entry ledger (A5 rule 7), claim payouts,
-- reconciliation runs and a public bucket for CMS images.
--
-- Money is integer minor units with a currency (A5 rule 6). Every write here runs from
-- audited server actions with the service role; clients only read their own rows.

-- ---------------------------------------------------------------------------------
-- System ledger accounts (one per currency). Wallet balances are the sum of entries.
-- ---------------------------------------------------------------------------------
insert into public.ledger_accounts(code, currency) values
  ('claims_expense_ngn','NGN'), ('claims_expense_ghs','GHS'),
  ('adjustments_ngn','NGN'),    ('adjustments_ghs','GHS'),
  ('payouts_clearing_ngn','NGN'), ('payouts_clearing_ghs','GHS'),
  ('earnings_expense_ngn','NGN'), ('earnings_expense_ghs','GHS')
on conflict do nothing;

create or replace function public.system_ledger_account(p_kind text, p_currency text)
returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.ledger_accounts
  where wallet_id is null and code = p_kind || '_' || lower(p_currency);
$$;
revoke all on function public.system_ledger_account(text,text) from public, anon, authenticated;
grant execute on function public.system_ledger_account(text,text) to service_role;

-- The wallet's balance account, created on first use.
create or replace function public.ensure_wallet_account(
  p_user_id uuid, p_organization_id uuid, p_currency text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_wallet uuid; v_account uuid;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  if (p_user_id is null) = (p_organization_id is null) then
    raise exception 'A wallet belongs to one user or one organization' using errcode='22023'; end if;
  if p_currency not in ('NGN','GHS') then raise exception 'Unsupported currency' using errcode='22023'; end if;
  if p_user_id is not null then
    insert into public.wallets(user_id, currency) values (p_user_id, p_currency) on conflict (user_id, currency) do nothing;
    select id into v_wallet from public.wallets where user_id = p_user_id and currency = p_currency;
  else
    insert into public.wallets(organization_id, currency) values (p_organization_id, p_currency)
      on conflict (organization_id, currency) do nothing;
    select id into v_wallet from public.wallets where organization_id = p_organization_id and currency = p_currency;
  end if;
  insert into public.ledger_accounts(wallet_id, code, currency) values (v_wallet, 'balance', p_currency)
    on conflict (wallet_id, code) do nothing;
  select id into v_account from public.ledger_accounts where wallet_id = v_wallet and code = 'balance';
  return v_account;
end $$;
revoke all on function public.ensure_wallet_account(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.ensure_wallet_account(uuid,uuid,text) to service_role;

create view public.wallet_balances with (security_invoker = true) as
  select w.id as wallet_id, w.user_id, w.organization_id, w.currency,
         coalesce(sum(e.amount_minor), 0)::bigint as balance_minor
  from public.wallets w
  left join public.ledger_accounts a on a.wallet_id = w.id
  left join public.ledger_entries e on e.account_id = a.id
  group by w.id;
revoke all on public.wallet_balances from public, anon, authenticated;
grant select on public.wallet_balances to service_role;

-- Customers, riders and partner admins read their own balances through this function.
create or replace function public.my_wallet_balances()
returns table(wallet_id uuid, organization_id uuid, currency text, balance_minor bigint)
language sql stable security definer set search_path = '' as $$
  select b.wallet_id, b.organization_id, b.currency, b.balance_minor
  from public.wallet_balances b
  where b.user_id = auth.uid()
     or (b.organization_id is not null and private.is_org_admin(b.organization_id));
$$;
revoke all on function public.my_wallet_balances() from public, anon;
grant execute on function public.my_wallet_balances() to authenticated;

-- A transfer that never takes a wallet below zero. The wallet row is locked so two
-- debits cannot both pass the balance check. Idempotent on the reference.
create or replace function public.post_wallet_transfer(
  p_reference text, p_kind text, p_debit_account uuid, p_credit_account uuid, p_amount_minor bigint
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_wallet uuid; v_balance bigint; v_existing uuid;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select id into v_existing from public.ledger_transactions where reference = p_reference;
  if v_existing is not null then return v_existing; end if;
  select wallet_id into v_wallet from public.ledger_accounts where id = p_debit_account;
  if v_wallet is not null then
    perform 1 from public.wallets where id = v_wallet for update;
    select coalesce(sum(e.amount_minor), 0) into v_balance
      from public.ledger_entries e join public.ledger_accounts a on a.id = e.account_id
      where a.wallet_id = v_wallet;
    if v_balance < p_amount_minor then
      raise exception 'Insufficient wallet balance' using errcode='P0001'; end if;
  end if;
  return public.post_ledger_transfer(p_reference, p_kind, p_debit_account, p_credit_account, p_amount_minor);
end $$;
revoke all on function public.post_wallet_transfer(text,text,uuid,uuid,bigint) from public, anon, authenticated;
grant execute on function public.post_wallet_transfer(text,text,uuid,uuid,bigint) to service_role;

-- ---------------------------------------------------------------------------------
-- Charge adjustments after weighing (balance due) and refunds (overpaid)
-- ---------------------------------------------------------------------------------
create table public.balance_charges (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments(id),
  measurement_id uuid not null unique references public.shipment_measurements(id),
  user_id uuid not null references auth.users(id),
  reference text not null unique check (reference ~ '^JMSADJ-[0-9a-f-]{36}$'),
  provider text check (provider in ('paystack','flutterwave','wallet')),
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null check (currency in ('NGN','GHS')),
  status text not null default 'pending' check (status in ('pending','paid','cancelled','waived')),
  provider_transaction_id text,
  checkout_url text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index balance_charges_shipment on public.balance_charges(shipment_id, created_at desc);
create unique index balance_charges_one_open on public.balance_charges(shipment_id) where status = 'pending';

alter table public.refunds add column measurement_id uuid unique references public.shipment_measurements(id);
alter table public.refunds drop constraint if exists refunds_status_check;
alter table public.refunds add constraint refunds_status_check
  check (status in ('requested','processing','completed','failed','cancelled'));
create unique index refunds_one_open_adjustment on public.refunds(payment_id)
  where measurement_id is not null and status = 'requested';

-- What the customer has paid for a shipment so far, net of completed refunds.
create or replace function public.shipment_net_paid(p_shipment_id uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce((select paid_amount_minor from public.shipments where id = p_shipment_id), 0)
       + coalesce((select sum(amount_minor) from public.balance_charges
                   where shipment_id = p_shipment_id and status = 'paid'), 0)
       - coalesce((select sum(r.amount_minor) from public.refunds r
                   join public.payments p on p.id = r.payment_id
                   where p.shipment_id = p_shipment_id and r.status in ('completed','processing')), 0);
$$;
revoke all on function public.shipment_net_paid(uuid) from public, anon, authenticated;
grant execute on function public.shipment_net_paid(uuid) to service_role;

-- After a measurement: cancel any open adjustment from an earlier measurement, then open
-- a balance charge (re-weighed heavier) or a refund request (lighter) for the difference
-- against what is already paid. Returns the kind and amount; 'none' when settled.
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
    if pay.id is null or pay.provider not in ('paystack','flutterwave') then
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
revoke all on function public.settle_measurement(uuid,uuid) from public, anon, authenticated;
grant execute on function public.settle_measurement(uuid,uuid) to service_role;

-- A balance charge paid through the provider (verified server-side first). Idempotent.
create or replace function public.mark_balance_charge_paid(
  p_charge_id uuid, p_provider text, p_provider_transaction_id text, p_amount_minor bigint, p_currency text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare c public.balance_charges;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into c from public.balance_charges where id = p_charge_id for update;
  if not found then return false; end if;
  if c.status = 'paid' then return true; end if;
  if c.status <> 'pending' or c.amount_minor <> p_amount_minor or c.currency <> p_currency then return false; end if;
  update public.balance_charges set status = 'paid', provider = p_provider,
    provider_transaction_id = p_provider_transaction_id, paid_at = now(), updated_at = now()
    where id = c.id;
  return true;
end $$;
revoke all on function public.mark_balance_charge_paid(uuid,text,text,bigint,text) from public, anon, authenticated;
grant execute on function public.mark_balance_charge_paid(uuid,text,text,bigint,text) to service_role;

-- Refund finished at the provider: mark it, mark the payment refunded once fully
-- refunded, and close a linked claim. Idempotent.
create or replace function public.complete_refund(p_refund_id uuid, p_provider_refund_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.refunds; v_total bigint; v_amount bigint;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into r from public.refunds where id = p_refund_id for update;
  if not found or r.status = 'completed' then return; end if;
  if r.status not in ('processing','requested') then raise exception 'Refund is not in progress' using errcode='22023'; end if;
  update public.refunds set status = 'completed', updated_at = now(),
    provider_refund_id = coalesce(nullif(p_provider_refund_id, ''), provider_refund_id) where id = r.id;
  select coalesce(sum(amount_minor), 0) into v_total from public.refunds where payment_id = r.payment_id and status = 'completed';
  select amount_minor into v_amount from public.payments where id = r.payment_id;
  if v_total >= v_amount then update public.payments set status = 'refunded', updated_at = now() where id = r.payment_id; end if;
  if r.claim_id is not null then
    update public.claims set status = 'paid', updated_at = now() where id = r.claim_id and status = 'approved';
  end if;
end $$;
revoke all on function public.complete_refund(uuid,text) from public, anon, authenticated;
grant execute on function public.complete_refund(uuid,text) to service_role;

-- ---------------------------------------------------------------------------------
-- Reconciliation runs against provider exports
-- ---------------------------------------------------------------------------------
create table public.reconciliation_runs (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('paystack','flutterwave')),
  file_name text not null check (length(file_name) between 1 and 200),
  period_from date,
  period_to date,
  row_count int not null check (row_count >= 0),
  matched int not null check (matched >= 0),
  mismatched int not null check (mismatched >= 0),
  missing_in_jms int not null check (missing_in_jms >= 0),
  missing_in_provider int not null check (missing_in_provider >= 0),
  results jsonb not null,
  run_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------
-- RLS: staff workflows use the service role; customers see their own records.
-- ---------------------------------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array['balance_charges','reconciliation_runs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
grant select on public.balance_charges to authenticated;
create policy "customer sees own balance charges" on public.balance_charges for select to authenticated
  using (user_id = auth.uid());
create trigger balance_charges_updated_at before update on public.balance_charges
  for each row execute function private.set_updated_at();

-- Public images for CMS content (hero slides, partner logos). Writes: service role only.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
  values ('cms-media', 'cms-media', true, 5242880, array['image/jpeg','image/png','image/webp'])
  on conflict (id) do nothing;
