-- Phase 6: approved rider and courier partner work, presence, and earned balances.
create table public.rider_presence (
  rider_id uuid primary key references auth.users(id) on delete cascade,
  is_online boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.rider_presence enable row level security;
grant select on public.rider_presence to authenticated;
create policy "rider reads own presence" on public.rider_presence for select to authenticated
  using (rider_id=auth.uid() and private.is_approved_rider());

alter table public.delivery_jobs
  add column offer_expires_at timestamptz,
  add column responded_at timestamptz,
  add column arrived_at timestamptz,
  add column commission_minor bigint check (commission_minor >= 0),
  add column commission_currency text check (commission_currency in ('NGN','GHS'));

create or replace function public.set_rider_presence(p_online boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_approved_rider() then raise exception 'Approved rider required' using errcode='42501'; end if;
  insert into public.rider_presence(rider_id,is_online) values(auth.uid(),p_online)
    on conflict(rider_id) do update set is_online=excluded.is_online,updated_at=now();
end $$;
revoke all on function public.set_rider_presence(boolean) from public,anon;
grant execute on function public.set_rider_presence(boolean) to authenticated;

create or replace function public.respond_delivery_job(p_job_id uuid,p_accept boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare j public.delivery_jobs; begin
  if not private.is_approved_rider() then raise exception 'Approved rider required' using errcode='42501'; end if;
  select * into j from public.delivery_jobs where id=p_job_id for update;
  if not found or j.rider_id is distinct from auth.uid() or j.status<>'assigned' then
    raise exception 'Job offer is unavailable' using errcode='42501'; end if;
  if p_accept and j.offer_expires_at is not null and j.offer_expires_at<now() then
    raise exception 'Job offer expired' using errcode='22023'; end if;
  update public.delivery_jobs set status=case when p_accept then 'in_progress' else 'cancelled' end,
    responded_at=now(),updated_at=now() where id=j.id;
  return case when p_accept then 'in_progress' else 'cancelled' end;
end $$;
revoke all on function public.respond_delivery_job(uuid,boolean) from public,anon;
grant execute on function public.respond_delivery_job(uuid,boolean) to authenticated;

create or replace function public.mark_rider_arrival(p_job_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_approved_rider() then raise exception 'Approved rider required' using errcode='42501'; end if;
  update public.delivery_jobs j set arrived_at=coalesce(j.arrived_at,now()),updated_at=now()
    from public.shipments s where j.id=p_job_id and j.shipment_id=s.id
      and j.kind='delivery' and j.rider_id=auth.uid()
      and j.status='in_progress' and s.status='out_for_delivery';
  if not found then raise exception 'Active delivery not found' using errcode='42501'; end if;
end $$;
revoke all on function public.mark_rider_arrival(uuid) from public,anon;
grant execute on function public.mark_rider_arrival(uuid) to authenticated;

create or replace function public.respond_partner_job(p_job_id uuid,p_accept boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare j public.delivery_jobs; begin
  select * into j from public.delivery_jobs where id=p_job_id for update;
  if not found or j.kind<>'line_haul' or j.partner_org_id is null or j.status<>'assigned'
    or not private.is_approved_partner_member(j.partner_org_id)
    or not exists(select 1 from public.organization_members m where m.organization_id=j.partner_org_id
      and m.user_id=auth.uid() and m.role='partner_admin') then
    raise exception 'Contract offer is unavailable' using errcode='42501'; end if;
  if p_accept and j.offer_expires_at is not null and j.offer_expires_at<now() then
    raise exception 'Contract offer expired' using errcode='22023'; end if;
  update public.delivery_jobs set status=case when p_accept then 'in_progress' else 'cancelled' end,
    responded_at=now(),updated_at=now() where id=j.id;
  return case when p_accept then 'in_progress' else 'cancelled' end;
end $$;
revoke all on function public.respond_partner_job(uuid,boolean) from public,anon;
grant execute on function public.respond_partner_job(uuid,boolean) to authenticated;

create table public.partner_earnings (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references public.delivery_jobs(id),
  rider_id uuid references auth.users(id),
  partner_org_id uuid references public.organizations(id),
  amount_minor bigint not null check(amount_minor > 0),
  currency text not null check(currency in ('NGN','GHS')),
  created_at timestamptz not null default now(),
  check ((rider_id is null) <> (partner_org_id is null))
);
alter table public.partner_earnings enable row level security;
grant select on public.partner_earnings to authenticated;
create policy "beneficiary reads earnings" on public.partner_earnings for select to authenticated using (
  (rider_id=auth.uid() and private.is_approved_rider()) or
  (partner_org_id is not null and private.is_approved_partner_member(partner_org_id)) or private.is_staff()
);

create table public.partner_payout_requests (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid references auth.users(id),
  partner_org_id uuid references public.organizations(id),
  requested_by uuid not null references auth.users(id),
  amount_minor bigint not null check(amount_minor > 0),
  currency text not null check(currency in ('NGN','GHS')),
  status text not null default 'requested' check(status in ('requested','processing','paid','rejected','reversed')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  provider_reference text,
  recipient_code text,
  transfer_code text,
  last_error text,
  note text,
  check ((rider_id is null) <> (partner_org_id is null))
);
create unique index partner_payout_provider_reference_unique on public.partner_payout_requests(provider_reference)
  where provider_reference is not null;
alter table public.partner_payout_requests enable row level security;
grant select on public.partner_payout_requests to authenticated;
create policy "beneficiary reads payouts" on public.partner_payout_requests for select to authenticated using (
  (rider_id=auth.uid() and private.is_approved_rider()) or
  (partner_org_id is not null and private.is_approved_partner_member(partner_org_id)) or private.is_staff()
);

-- All payout creation and balance checks are serialized per beneficiary.
create or replace function public.request_partner_payout(
  p_rider_id uuid,p_partner_org_id uuid,p_amount_minor bigint,p_currency text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_earned bigint; v_reserved bigint; v_id uuid; begin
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
  select coalesce(sum(amount_minor),0) into v_earned from public.partner_earnings
    where rider_id is not distinct from p_rider_id and partner_org_id is not distinct from p_partner_org_id
      and currency=p_currency;
  select coalesce(sum(amount_minor),0) into v_reserved from public.partner_payout_requests
    where rider_id is not distinct from p_rider_id and partner_org_id is not distinct from p_partner_org_id
      and currency=p_currency and status in ('requested','processing','paid');
  if p_amount_minor>v_earned-v_reserved then raise exception 'Insufficient earned balance' using errcode='22023'; end if;
  insert into public.partner_payout_requests(rider_id,partner_org_id,requested_by,amount_minor,currency)
    values(p_rider_id,p_partner_org_id,auth.uid(),p_amount_minor,p_currency) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.request_partner_payout(uuid,uuid,bigint,text) from public,anon;
grant execute on function public.request_partner_payout(uuid,uuid,bigint,text) to authenticated;

create or replace function private.finish_rider_job() returns trigger
language plpgsql set search_path = '' as $$
declare j public.delivery_jobs; begin
  if new.status<>'delivered' then return new; end if;
  for j in select * from public.delivery_jobs where shipment_id=new.shipment_id and kind='delivery'
    and status='in_progress' for update loop
    update public.delivery_jobs set status='completed',updated_at=now() where id=j.id;
    if j.commission_minor is not null and j.commission_minor>0 and j.commission_currency is not null
       and (j.rider_id is not null or j.partner_org_id is not null) then
      insert into public.partner_earnings(job_id,rider_id,partner_org_id,amount_minor,currency)
        values(j.id,j.rider_id,case when j.rider_id is null then j.partner_org_id else null end,
          j.commission_minor,j.commission_currency)
        on conflict(job_id) do nothing;
    end if;
  end loop;
  return new;
end $$;
create trigger finish_rider_job after insert on public.tracking_events
  for each row execute function private.finish_rider_job();

create or replace function private.finish_partner_manifest() returns trigger
language plpgsql set search_path = '' as $$
declare j public.delivery_jobs; begin
  if new.status<>'received' or old.status='received' or new.partner_org_id is null then return new; end if;
  for j in select dj.* from public.delivery_jobs dj
    join public.manifest_shipments ms on ms.shipment_id=dj.shipment_id
    where ms.manifest_id=new.id and dj.partner_org_id=new.partner_org_id
      and dj.kind='line_haul' and dj.status='in_progress' for update of dj loop
    update public.delivery_jobs set status='completed',updated_at=now() where id=j.id;
    if j.commission_minor is not null and j.commission_minor>0 and j.commission_currency is not null then
      insert into public.partner_earnings(job_id,partner_org_id,amount_minor,currency)
        values(j.id,j.partner_org_id,j.commission_minor,j.commission_currency)
        on conflict(job_id) do nothing;
    end if;
  end loop;
  return new;
end $$;
create trigger finish_partner_manifest after update of status on public.manifests
  for each row execute function private.finish_partner_manifest();

alter table public.notifications alter column event_id drop not null;
alter table public.notifications add column job_id uuid references public.delivery_jobs(id);
alter table public.notifications add constraint notification_source check ((event_id is null) <> (job_id is null));
create unique index notification_job_user on public.notifications(job_id,user_id) where job_id is not null;
create table public.job_push_outbox (
  job_id uuid not null references public.delivery_jobs(id),
  user_id uuid not null references auth.users(id),
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key(job_id,user_id)
);
alter table public.job_push_outbox enable row level security;
revoke all on public.job_push_outbox from anon,authenticated;
create table public.job_push_deliveries (
  job_id uuid not null references public.delivery_jobs(id),
  endpoint text not null,
  sent_at timestamptz not null default now(),
  primary key(job_id,endpoint)
);
alter table public.job_push_deliveries enable row level security;
revoke all on public.job_push_deliveries from anon,authenticated;
create or replace function private.queue_job_offer() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_tracking text; begin
  if new.status<>'assigned' then return new; end if;
  if tg_op='UPDATE' and old.status='assigned' and old.rider_id is not distinct from new.rider_id
    and old.partner_org_id is not distinct from new.partner_org_id then return new; end if;
  select tracking_id into v_tracking from public.shipments where id=new.shipment_id;
  for v_user in
    select new.rider_id where new.rider_id is not null
    union select m.user_id from public.organization_members m
      where m.organization_id=new.partner_org_id and m.role in ('partner_admin','partner_staff')
  loop
    insert into public.notifications(user_id,job_id,shipment_id,title,body,href)
      values(v_user,new.id,new.shipment_id,'New JMS job offer',
        'Review '||v_tracking||' before the offer expires.',
        case when new.rider_id is not null then '/rider' else '/partner' end)
      on conflict do nothing;
    insert into public.job_push_outbox(job_id,user_id) values(new.id,v_user) on conflict do nothing;
  end loop;
  return new;
end $$;
create trigger queue_job_offer after insert or update of status,rider_id,partner_org_id on public.delivery_jobs
  for each row execute function private.queue_job_offer();
do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.delivery_jobs;
  end if;
end $$;

create index partner_earnings_rider on public.partner_earnings(rider_id,created_at desc);
create index partner_earnings_org on public.partner_earnings(partner_org_id,created_at desc);
create index partner_payouts_rider on public.partner_payout_requests(rider_id,created_at desc);
create index partner_payouts_org on public.partner_payout_requests(partner_org_id,created_at desc);

create table public.rider_reviews (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references public.delivery_jobs(id),
  rider_id uuid not null references auth.users(id),
  customer_id uuid not null references auth.users(id),
  rating int not null check(rating between 1 and 5),
  comment text check(length(comment)<=1000),
  created_at timestamptz not null default now()
);
alter table public.rider_reviews enable row level security;
grant select on public.rider_reviews to authenticated;
create policy "rider and customer see review" on public.rider_reviews for select to authenticated
  using(rider_id=auth.uid() or customer_id=auth.uid() or private.is_staff());
create or replace function public.rate_delivery(p_job_id uuid,p_rating int,p_comment text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare j public.delivery_jobs; s public.shipments; v_id uuid; begin
  select * into j from public.delivery_jobs where id=p_job_id;
  select * into s from public.shipments where id=j.shipment_id;
  if j.kind<>'delivery' or j.status<>'completed' or j.rider_id is null or
    s.status<>'delivered' or s.sender_user_id is distinct from auth.uid() or
    p_rating not between 1 and 5 or length(coalesce(p_comment,''))>1000 then
    raise exception 'Review is not allowed' using errcode='42501'; end if;
  insert into public.rider_reviews(job_id,rider_id,customer_id,rating,comment)
    values(j.id,j.rider_id,auth.uid(),p_rating,nullif(trim(p_comment),'')) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.rate_delivery(uuid,int,text) from public,anon;
grant execute on function public.rate_delivery(uuid,int,text) to authenticated;

create table public.partner_team_invites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  email text not null check(length(email) between 5 and 320),
  token_hash text not null unique,
  invited_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index partner_team_invites_org on public.partner_team_invites(organization_id,created_at desc);
alter table public.partner_team_invites enable row level security;
revoke all on public.partner_team_invites from anon,authenticated;

-- Client action IDs make offline retries safe if a network response is lost after commit.
create table public.offline_scan_results (
  actor_id uuid not null references auth.users(id) on delete cascade,
  action_id uuid not null,
  event_id uuid not null references public.tracking_events(id),
  created_at timestamptz not null default now(),
  primary key(actor_id,action_id)
);
alter table public.offline_scan_results enable row level security;
revoke all on public.offline_scan_results from anon,authenticated;

create table public.pickup_evidence (
  event_id uuid primary key references public.tracking_events(id),
  shipment_id uuid not null references public.shipments(id),
  rider_id uuid not null references auth.users(id),
  photo_path text not null,
  created_at timestamptz not null default now()
);
alter table public.pickup_evidence enable row level security;
grant select on public.pickup_evidence to authenticated;
create policy "shipment parties read pickup evidence" on public.pickup_evidence for select to authenticated
  using (exists(select 1 from public.shipments s where s.id=shipment_id));
create policy "assigned rider uploads pickup photo" on storage.objects for insert to authenticated
  with check(bucket_id='shipment-media' and split_part(name,'/',1) ~ '^[0-9a-f-]{36}$'
    and split_part(name,'/',2)=auth.uid()::text and split_part(name,'/',3) like 'pickup-%'
    and private.is_approved_rider() and exists(select 1 from public.delivery_jobs j
      where j.shipment_id=split_part(name,'/',1)::uuid and j.rider_id=auth.uid()
        and j.kind='pickup' and j.status='in_progress'));

create or replace function public.append_tracking_event_offline(
  p_action_id uuid,p_shipment_id uuid,p_status text,p_city text default null,
  p_country_code text default null,p_note text default null,p_correction_of uuid default null,
  p_delivery_code text default null,p_photo_path text default null,p_signature_path text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; begin
  if auth.uid() is null or p_action_id is null then raise exception 'Sign in first' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p_action_id::text,0));
  select event_id into v_id from public.offline_scan_results where actor_id=auth.uid() and action_id=p_action_id;
  if found then return v_id; end if;
  v_id := public.append_tracking_event(p_shipment_id,p_status,p_city,p_country_code,p_note,
    p_correction_of,p_delivery_code,p_photo_path,p_signature_path);
  if v_id is not null then
    if p_status='collected' and p_photo_path is not null then
      if not exists(select 1 from public.delivery_jobs j where j.shipment_id=p_shipment_id
        and j.rider_id=auth.uid() and j.kind='pickup' and j.status='in_progress') or
        not exists(select 1 from storage.objects o where o.bucket_id='shipment-media'
          and o.name=p_photo_path and split_part(o.name,'/',1)=p_shipment_id::text
          and split_part(o.name,'/',2)=auth.uid()::text) then
        raise exception 'Pickup photo or assignment unavailable' using errcode='42501';
      end if;
      insert into public.pickup_evidence(event_id,shipment_id,rider_id,photo_path)
        values(v_id,p_shipment_id,auth.uid(),p_photo_path);
      update public.delivery_jobs set status='completed',updated_at=now()
        where shipment_id=p_shipment_id and rider_id=auth.uid() and kind='pickup' and status='in_progress';
    end if;
    insert into public.offline_scan_results(actor_id,action_id,event_id) values(auth.uid(),p_action_id,v_id);
  end if;
  return v_id;
end $$;
revoke all on function public.append_tracking_event_offline(uuid,uuid,text,text,text,text,uuid,text,text,text) from public,anon;
grant execute on function public.append_tracking_event_offline(uuid,uuid,text,text,text,text,uuid,text,text,text) to authenticated;

-- Accept one verified proof method for rider delivery while retaining OTP attempt limits.
create or replace function public.append_tracking_event(
  p_shipment_id uuid, p_status text, p_city text default null,
  p_country_code text default null, p_note text default null,
  p_correction_of uuid default null, p_delivery_code text default null,
  p_photo_path text default null, p_signature_path text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  s public.shipments;
  v_id uuid;
  v_code text;
  v_random bytea;
  v_verify public.delivery_verifications;
  v_staff boolean;
  v_method text;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  v_staff := private.is_staff();
  select * into s from public.shipments where id = p_shipment_id for update;
  if not found then raise exception 'Shipment not found' using errcode = '22023'; end if;
  if not v_staff and not exists (
    select 1 from public.delivery_jobs j where j.shipment_id = s.id
      and j.status in ('assigned','in_progress')
      and ((j.rider_id = auth.uid() and private.is_approved_rider())
        or (j.partner_org_id is not null and private.is_approved_partner_member(j.partner_org_id)))
  ) then raise exception 'Not assigned to this shipment' using errcode = '42501'; end if;
  if p_status not in ('booked','collected','at_origin_hub','export_cleared','in_transit',
    'at_destination_hub','out_for_delivery','delivered','on_hold','customs_hold',
    'delivery_attempted','address_issue','damaged','returned_to_sender','cancelled') then
    raise exception 'Invalid status' using errcode = '22023';
  end if;
  if p_status = 'export_cleared' and split_part(s.tracking_id,'-',2) = split_part(s.tracking_id,'-',3) then
    raise exception 'Domestic shipment has no export clearance' using errcode = '22023';
  end if;
  if s.status in ('delivered','cancelled','returned_to_sender') and p_correction_of is null then
    raise exception 'This shipment is closed' using errcode='22023';
  end if;
  if not v_staff and p_status not in ('collected','out_for_delivery','delivered','delivery_attempted','address_issue') then
    raise exception 'This scan requires JMS staff' using errcode='42501';
  end if;
  if p_status = 'delivered' and s.status <> 'out_for_delivery' then
    raise exception 'Shipment is not out for delivery' using errcode='22023';
  end if;
  if p_correction_of is not null then
    if not v_staff or nullif(trim(p_note),'') is null or not exists (
      select 1 from public.tracking_events where id = p_correction_of and shipment_id = s.id
    ) then raise exception 'Correction requires staff and a reason' using errcode = '42501'; end if;
  end if;
  if p_status = 'delivered' then
    if p_photo_path is not null and not exists(select 1 from storage.objects
      where bucket_id='shipment-media' and name=p_photo_path and split_part(name,'/',1)=s.id::text) then
      raise exception 'Proof photo not found' using errcode='22023'; end if;
    if p_signature_path is not null and not exists(select 1 from storage.objects
      where bucket_id='shipment-media' and name=p_signature_path and split_part(name,'/',1)=s.id::text) then
      raise exception 'Signature not found' using errcode='22023'; end if;
    if nullif(p_delivery_code,'') is not null then
      select * into v_verify from public.delivery_verifications where shipment_id = s.id for update;
      if not found or v_verify.expires_at < now() or v_verify.attempts >= 5 then
        raise exception 'Delivery code expired or locked' using errcode = '22023';
      end if;
      if v_verify.code_hash <> extensions.crypt(p_delivery_code, v_verify.code_hash) then
        update public.delivery_verifications set attempts = attempts + 1 where shipment_id = s.id;
        return null; -- commit the failed-attempt counter
      end if;
      update public.delivery_verifications set verified_at = now() where shipment_id = s.id;
      v_method := 'otp';
    elsif p_signature_path is not null then
      v_method := 'signature';
    elsif p_photo_path is not null then
      v_method := 'photo';
    else
      raise exception 'Delivery code, signature or photo required' using errcode = '22023';
    end if;
  end if;
  perform set_config('jms.tracking_write','on',true);
  insert into public.tracking_events(shipment_id,status,city,country_code,note,correction_of,actor_id)
    values(s.id,p_status,left(p_city,120),p_country_code,left(p_note,1000),p_correction_of,auth.uid()) returning id into v_id;
  update public.shipments set status = p_status where id = s.id;
  perform set_config('jms.tracking_write','off',true);
  if v_staff then
    insert into public.audit_log(actor_id,action,entity_type,entity_id,before,after)
      values(auth.uid(),'append_tracking_event','shipment',s.id::text,
        jsonb_build_object('status',s.status),
        jsonb_build_object('status',p_status,'event_id',v_id,'correction_of',p_correction_of));
  end if;
  if p_status = 'out_for_delivery' then
    v_random := extensions.gen_random_bytes(4);
    v_code := lpad(((get_byte(v_random,0)::bigint * 16777216
      + get_byte(v_random,1)::bigint * 65536
      + get_byte(v_random,2)::bigint * 256
      + get_byte(v_random,3)::bigint) % 1000000)::text,6,'0');
    insert into public.delivery_verifications(shipment_id,code_hash,expires_at)
      values(s.id,extensions.crypt(v_code,extensions.gen_salt('bf')),now() + interval '1 day')
      on conflict(shipment_id) do update set code_hash=excluded.code_hash,
        expires_at=excluded.expires_at, attempts=0, verified_at=null;
    -- Code is stored only in a private queue payload for delivery to the receiver.
    insert into public.delivery_code_outbox(shipment_id,event_id,code) values(s.id,v_id,v_code);
  elsif p_status = 'delivered' then
    insert into public.proof_of_delivery(shipment_id,event_id,verified_by,verification_method,photo_path,signature_path)
      values(s.id,v_id,auth.uid(),v_method,p_photo_path,p_signature_path);
  end if;
  return v_id;
end $$;
