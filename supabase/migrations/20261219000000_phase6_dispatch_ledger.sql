-- Phase 6 follow-up:
-- 1. JMS operations can offer pickup, delivery and line-haul jobs to approved riders and
--    partner companies, with a commission and an offer window (reassigning cancels the
--    previous offer). Without this the rider and partner job boards could never fill.
-- 2. Rider and partner earnings sit on the double-entry ledger (A5 rule 7): every earned
--    commission and every paid payout is a balanced journal, and the earned balance is
--    the sum of ledger entries.

-- ---------------------------------------------------------------------------------
-- Dispatch
-- ---------------------------------------------------------------------------------
create unique index if not exists delivery_jobs_one_active on public.delivery_jobs(shipment_id, kind)
  where status in ('open','assigned','in_progress');

create or replace function public.dispatch_delivery_job(
  p_shipment_id uuid, p_kind text, p_rider_id uuid, p_partner_org_id uuid,
  p_commission_minor bigint, p_currency text, p_offer_minutes int
) returns uuid language plpgsql security definer set search_path = '' as $$
declare s public.shipments; v_id uuid;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  if p_kind not in ('pickup','delivery','line_haul') then raise exception 'Invalid job kind' using errcode='22023'; end if;
  if (p_rider_id is null) = (p_partner_org_id is null) then
    raise exception 'Assign a rider or a partner company' using errcode='22023'; end if;
  if p_kind = 'line_haul' and p_partner_org_id is null then
    raise exception 'Line-haul jobs go to a partner company' using errcode='22023'; end if;
  if p_commission_minor is null or p_commission_minor < 0 or p_currency not in ('NGN','GHS') then
    raise exception 'Invalid commission' using errcode='22023'; end if;
  if p_offer_minutes is null or p_offer_minutes not between 1 and 10080 then
    raise exception 'Offer window must be between 1 minute and 7 days' using errcode='22023'; end if;
  select * into s from public.shipments where id = p_shipment_id for update;
  if not found then raise exception 'Shipment not found' using errcode='22023'; end if;
  if s.status in ('delivered','cancelled','returned_to_sender') then
    raise exception 'This shipment is closed' using errcode='22023'; end if;
  if p_rider_id is not null and not (
    exists(select 1 from public.user_roles where user_id = p_rider_id and role = 'rider')
    and exists(select 1 from public.rider_applications where user_id = p_rider_id and status = 'approved')
  ) then raise exception 'Rider is not approved' using errcode='42501'; end if;
  if p_partner_org_id is not null and not exists(
    select 1 from public.organizations where id = p_partner_org_id and kind = 'partner' and status = 'approved'
  ) then raise exception 'Partner company is not approved' using errcode='42501'; end if;
  -- Reassignment: the previous open offer or active job of this kind is cancelled.
  update public.delivery_jobs set status = 'cancelled', updated_at = now()
    where shipment_id = s.id and kind = p_kind and status in ('open','assigned','in_progress');
  insert into public.delivery_jobs(shipment_id, kind, rider_id, partner_org_id, status,
      offer_expires_at, commission_minor, commission_currency)
    values (s.id, p_kind, p_rider_id, p_partner_org_id, 'assigned',
      now() + make_interval(mins => p_offer_minutes), nullif(p_commission_minor, 0),
      case when p_commission_minor > 0 then p_currency end)
    returning id into v_id;
  return v_id;
end $$;
revoke all on function public.dispatch_delivery_job(uuid,text,uuid,uuid,bigint,text,int) from public, anon, authenticated;
grant execute on function public.dispatch_delivery_job(uuid,text,uuid,uuid,bigint,text,int) to service_role;

-- ---------------------------------------------------------------------------------
-- Ledger helpers usable from triggers (no service-role check: callers are trusted
-- definer functions and triggers, never exposed to clients).
-- ---------------------------------------------------------------------------------
create or replace function private.wallet_ledger_account(
  p_user_id uuid, p_organization_id uuid, p_currency text, p_code text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_wallet uuid; v_account uuid;
begin
  if (p_user_id is null) = (p_organization_id is null) then
    raise exception 'A wallet belongs to one user or one organization' using errcode='22023'; end if;
  if p_user_id is not null then
    insert into public.wallets(user_id, currency) values (p_user_id, p_currency) on conflict (user_id, currency) do nothing;
    select id into v_wallet from public.wallets where user_id = p_user_id and currency = p_currency;
  else
    insert into public.wallets(organization_id, currency) values (p_organization_id, p_currency)
      on conflict (organization_id, currency) do nothing;
    select id into v_wallet from public.wallets where organization_id = p_organization_id and currency = p_currency;
  end if;
  insert into public.ledger_accounts(wallet_id, code, currency) values (v_wallet, p_code, p_currency)
    on conflict (wallet_id, code) do nothing;
  select id into v_account from public.ledger_accounts where wallet_id = v_wallet and code = p_code;
  return v_account;
end $$;
revoke all on function private.wallet_ledger_account(uuid,uuid,text,text) from public, anon, authenticated;

create or replace function private.post_journal(
  p_reference text, p_kind text, p_debit uuid, p_credit uuid, p_amount_minor bigint
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; d text; c text;
begin
  select id into v_id from public.ledger_transactions where reference = p_reference;
  if v_id is not null then return v_id; end if;
  if p_amount_minor <= 0 or p_debit = p_credit then raise exception 'Invalid ledger transfer' using errcode='22023'; end if;
  select currency into d from public.ledger_accounts where id = p_debit;
  select currency into c from public.ledger_accounts where id = p_credit;
  if d is null or d is distinct from c then raise exception 'Ledger currency mismatch' using errcode='22023'; end if;
  insert into public.ledger_transactions(reference, kind) values (p_reference, p_kind) returning id into v_id;
  perform set_config('jms.ledger_write','on',true);
  insert into public.ledger_entries(transaction_id, account_id, amount_minor)
    values (v_id, p_debit, -p_amount_minor), (v_id, p_credit, p_amount_minor);
  perform set_config('jms.ledger_write','off',true);
  return v_id;
end $$;
revoke all on function private.post_journal(text,text,uuid,uuid,bigint) from public, anon, authenticated;

-- A wallet's spendable balance counts only its 'balance' account. Other accounts on the
-- same wallet (earnings, credit line) are separate sub-ledgers.
create or replace view public.wallet_balances with (security_invoker = true) as
  select w.id as wallet_id, w.user_id, w.organization_id, w.currency,
         coalesce(sum(e.amount_minor), 0)::bigint as balance_minor
  from public.wallets w
  left join public.ledger_accounts a on a.wallet_id = w.id and a.code = 'balance'
  left join public.ledger_entries e on e.account_id = a.id
  group by w.id;

-- The balance check in post_wallet_transfer must look at the same account it debits.
create or replace function public.post_wallet_transfer(
  p_reference text, p_kind text, p_debit_account uuid, p_credit_account uuid, p_amount_minor bigint
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_wallet uuid; v_code text; v_balance bigint; v_existing uuid;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select id into v_existing from public.ledger_transactions where reference = p_reference;
  if v_existing is not null then return v_existing; end if;
  select wallet_id, code into v_wallet, v_code from public.ledger_accounts where id = p_debit_account;
  if v_wallet is not null and v_code <> 'credit' then
    perform 1 from public.wallets where id = v_wallet for update;
    select coalesce(sum(e.amount_minor), 0) into v_balance
      from public.ledger_entries e where e.account_id = p_debit_account;
    if v_balance < p_amount_minor then
      raise exception 'Insufficient wallet balance' using errcode='P0001'; end if;
  end if;
  return public.post_ledger_transfer(p_reference, p_kind, p_debit_account, p_credit_account, p_amount_minor);
end $$;

-- ---------------------------------------------------------------------------------
-- Earnings and payouts on the ledger
-- ---------------------------------------------------------------------------------
create or replace function private.post_partner_earning() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.post_journal('earning:' || new.id, 'job_earning',
    public.system_ledger_account('earnings_expense', new.currency),
    private.wallet_ledger_account(new.rider_id, new.partner_org_id, new.currency, 'earnings'),
    new.amount_minor);
  return new;
end $$;
drop trigger if exists post_partner_earning on public.partner_earnings;
create trigger post_partner_earning after insert on public.partner_earnings
  for each row execute function private.post_partner_earning();

create or replace function private.post_partner_payout() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_earnings uuid; v_clearing uuid;
begin
  if new.status is not distinct from old.status then return new; end if;
  v_earnings := private.wallet_ledger_account(new.rider_id, new.partner_org_id, new.currency, 'earnings');
  v_clearing := public.system_ledger_account('payouts_clearing', new.currency);
  if new.status = 'paid' then
    perform private.post_journal('payout:' || new.id, 'payout_paid', v_earnings, v_clearing, new.amount_minor);
  elsif new.status = 'reversed' and old.status = 'paid' then
    perform private.post_journal('payout-reversal:' || new.id, 'payout_reversed', v_clearing, v_earnings, new.amount_minor);
  end if;
  return new;
end $$;
drop trigger if exists post_partner_payout on public.partner_payout_requests;
create trigger post_partner_payout after update of status on public.partner_payout_requests
  for each row execute function private.post_partner_payout();

-- Backfill anything recorded before the ledger postings existed (idempotent references).
do $$ declare e record; p record; begin
  for e in select * from public.partner_earnings loop
    perform private.post_journal('earning:' || e.id, 'job_earning',
      public.system_ledger_account('earnings_expense', e.currency),
      private.wallet_ledger_account(e.rider_id, e.partner_org_id, e.currency, 'earnings'), e.amount_minor);
  end loop;
  for p in select * from public.partner_payout_requests where status = 'paid' loop
    perform private.post_journal('payout:' || p.id, 'payout_paid',
      private.wallet_ledger_account(p.rider_id, p.partner_org_id, p.currency, 'earnings'),
      public.system_ledger_account('payouts_clearing', p.currency), p.amount_minor);
  end loop;
end $$;

-- Earned balance = ledger 'earnings' account; available = earned minus payouts in flight.
create or replace function private.earnings_available(p_rider_id uuid, p_partner_org_id uuid, p_currency text)
returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce((
    select sum(e.amount_minor) from public.ledger_entries e
      join public.ledger_accounts a on a.id = e.account_id and a.code = 'earnings'
      join public.wallets w on w.id = a.wallet_id
    where w.currency = p_currency
      and w.user_id is not distinct from p_rider_id and w.organization_id is not distinct from p_partner_org_id
  ), 0) - coalesce((
    select sum(amount_minor) from public.partner_payout_requests
    where rider_id is not distinct from p_rider_id and partner_org_id is not distinct from p_partner_org_id
      and currency = p_currency and status in ('requested','processing')
  ), 0);
$$;
revoke all on function private.earnings_available(uuid,uuid,text) from public, anon, authenticated;

create or replace function public.my_earnings_balances()
returns table(organization_id uuid, currency text, earned_minor bigint, pending_minor bigint, available_minor bigint)
language sql stable security definer set search_path = '' as $$
  with mine as (
    select w.organization_id, w.currency, w.user_id, a.id as account_id
    from public.wallets w join public.ledger_accounts a on a.wallet_id = w.id and a.code = 'earnings'
    where (w.user_id = auth.uid() and private.is_approved_rider())
       or (w.organization_id is not null and private.is_approved_partner_member(w.organization_id))
  )
  select m.organization_id, m.currency,
    coalesce((select sum(e.amount_minor) from public.ledger_entries e where e.account_id = m.account_id), 0)::bigint,
    coalesce((select sum(r.amount_minor) from public.partner_payout_requests r
      where r.rider_id is not distinct from m.user_id and r.partner_org_id is not distinct from m.organization_id
        and r.currency = m.currency and r.status in ('requested','processing')), 0)::bigint,
    private.earnings_available(m.user_id, m.organization_id, m.currency)
  from mine m;
$$;
revoke all on function public.my_earnings_balances() from public, anon;
grant execute on function public.my_earnings_balances() to authenticated;

-- Payout requests check the ledger balance (same rules as before otherwise).
create or replace function public.request_partner_payout(
  p_rider_id uuid,p_partner_org_id uuid,p_amount_minor bigint,p_currency text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; begin
  if p_amount_minor<=0 or p_currency not in ('NGN','GHS') or
     ((p_rider_id is null) = (p_partner_org_id is null)) then
    raise exception 'Invalid payout request' using errcode='22023'; end if;
  if p_rider_id is not null then
    if p_rider_id is distinct from auth.uid() or not private.is_approved_rider() or not exists (
      select 1 from public.rider_applications a where a.user_id=auth.uid() and a.payout_verified_at is not null
    ) then raise exception 'Verified rider bank account required' using errcode='42501'; end if;
    perform pg_advisory_xact_lock(hashtextextended(p_rider_id::text,0));
  else
    if not private.is_approved_partner_member(p_partner_org_id) or not exists (
      select 1 from public.organization_members m where m.organization_id=p_partner_org_id
        and m.user_id=auth.uid() and m.role='partner_admin'
    ) or not exists(select 1 from public.partner_applications a where a.organization_id=p_partner_org_id
      and a.payout_verified_at is not null) then
      raise exception 'Verified partner bank account required' using errcode='42501'; end if;
    perform pg_advisory_xact_lock(hashtextextended(p_partner_org_id::text,0));
  end if;
  if p_amount_minor > private.earnings_available(p_rider_id, p_partner_org_id, p_currency) then
    raise exception 'Insufficient earned balance' using errcode='22023'; end if;
  insert into public.partner_payout_requests(rider_id,partner_org_id,requested_by,amount_minor,currency)
    values(p_rider_id,p_partner_org_id,auth.uid(),p_amount_minor,p_currency) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.request_partner_payout(uuid,uuid,bigint,text) from public,anon;
grant execute on function public.request_partner_payout(uuid,uuid,bigint,text) to authenticated;
