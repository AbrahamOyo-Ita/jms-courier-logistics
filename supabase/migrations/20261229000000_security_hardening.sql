-- Security hardening from the pre-launch audit (29 Dec 2026). Additive: replaces helper
-- functions and policies, adds guards, and changes no table data.

-- ---------------------------------------------------------------------------------
-- 1. Staff access needs two-factor in the database too
-- ---------------------------------------------------------------------------------
-- The app already sends staff to two-factor before /admin. The Data API is reachable
-- without the app, so a stolen staff password alone could read staff-visible rows. Every
-- staff policy goes through the helpers below, so the check lives here. Customers,
-- merchants, riders, drivers and partners are unaffected.
create or replace function private.session_is_aal2()
returns boolean language sql stable set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

create or replace function private.is_staff_role(r public.app_role)
returns boolean language sql immutable set search_path = '' as $$
  select r = any (array['super_admin', 'country_admin', 'office_manager', 'operations_manager',
    'finance_officer', 'support_agent', 'partner_manager', 'transport_manager', 'road_transport_manager',
    'sea_transport_manager', 'air_transport_manager', 'logistics_manager', 'dispatch_officer']::public.app_role[]);
$$;

create or replace function private.has_role(r public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = r)
    and (not private.is_staff_role(r) or private.session_is_aal2());
$$;

create or replace function private.has_any_role(rs public.app_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = any (rs)
      and (not private.is_staff_role(role) or private.session_is_aal2())
  );
$$;

grant execute on function private.session_is_aal2(), private.is_staff_role(public.app_role)
  to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------------
-- 2. Policies that called a function signed-in users may not execute
-- ---------------------------------------------------------------------------------
-- private.user_has_any_role() is revoked from API roles, so both policies failed with
-- "permission denied" for everyone: passengers could not see their own refunds and
-- operators could not see their agreements.
drop policy if exists "operator or staff agreements" on public.operator_agreements;
create policy "operator or staff agreements" on public.operator_agreements for select to authenticated
  using (private.is_org_member(operator_id) or private.is_transport_staff());

drop policy if exists "own or staff refunds" on public.transport_refunds;
create policy "own or staff refunds" on public.transport_refunds for select to authenticated
  using (user_id = auth.uid() or private.is_transport_staff());

-- ---------------------------------------------------------------------------------
-- 3. Refunds can never add up to more than the payment, even when two are created at once
-- ---------------------------------------------------------------------------------
create or replace function private.guard_refund_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_paid bigint; v_used bigint;
begin
  -- Serialises refunds on the same payment.
  select amount_minor into v_paid from public.payments where id = new.payment_id for update;
  -- Re-weigh adjustments are calculated against the shipment's net paid amount, which can
  -- include a separate balance payment; settle_measurement() already bounds them.
  if new.measurement_id is null then
    select coalesce(sum(amount_minor), 0) into v_used from public.refunds
      where payment_id = new.payment_id and status in ('requested', 'processing', 'completed');
    if v_used + new.amount_minor > v_paid then
      raise exception 'Refunds would exceed the payment' using errcode = '23514';
    end if;
  end if;
  if new.claim_id is not null then
    perform 1 from public.claims where id = new.claim_id for update;
    if exists (select 1 from public.ledger_transactions where reference = 'claim:' || new.claim_id) then
      raise exception 'This claim was already paid to the wallet' using errcode = '23505';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.guard_refund_insert() from public, anon, authenticated;
create trigger refunds_guard_insert before insert on public.refunds
  for each row execute function private.guard_refund_insert();

-- One live refund per claim.
create unique index refunds_one_live_claim on public.refunds (claim_id)
  where claim_id is not null and status in ('requested', 'processing', 'completed');

-- A claim is paid once: by refund or to the wallet, never both.
create or replace function private.guard_claim_payout() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_claim uuid;
begin
  if new.reference !~ '^claim:[0-9a-f-]{36}$' then return new; end if;
  v_claim := substr(new.reference, 7)::uuid;
  perform 1 from public.claims where id = v_claim for update;
  if exists (select 1 from public.refunds where claim_id = v_claim
      and status in ('requested', 'processing', 'completed')) then
    raise exception 'This claim already has a refund' using errcode = '23505';
  end if;
  return new;
end $$;
revoke all on function private.guard_claim_payout() from public, anon, authenticated;
create trigger ledger_guard_claim_payout before insert on public.ledger_transactions
  for each row execute function private.guard_claim_payout();

-- ---------------------------------------------------------------------------------
-- 4. Public tracking: rider free text stays private
-- ---------------------------------------------------------------------------------
-- Anyone who knows or guesses a tracking ID can read this projection. Notes typed at the
-- door can name a neighbour or describe an address, so they are only shown to the signed-in
-- sender and receiver. Notes on staff statuses (holds, customs, corrections) stay public.
create or replace function public.get_public_tracking(p_tracking_id text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'tracking_id',s.tracking_id,'status',s.status,
    'origin_city',s.origin_city_id,'origin_country',split_part(s.tracking_id,'-',2),
    'destination_city',s.destination_city_id,'destination_country',split_part(s.tracking_id,'-',3),
    'eta',s.eta,'events',coalesce((select jsonb_agg(jsonb_build_object(
      'status',e.status,'city',e.city,'country',e.country_code,
      'occurred_at',e.occurred_at,
      'note',case when e.correction_of is not null
          or e.status not in ('collected','out_for_delivery','delivered','delivery_attempted','address_issue')
        then e.note end) order by e.occurred_at,e.id)
      from public.tracking_events e where e.shipment_id=s.id),'[]'::jsonb))
  from public.shipments s where s.tracking_id = p_tracking_id limit 1;
$$;
revoke all on function public.get_public_tracking(text) from public;
grant execute on function public.get_public_tracking(text) to anon,authenticated;
