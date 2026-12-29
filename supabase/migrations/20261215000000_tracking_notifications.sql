-- Phase 4. Event writes go through one validated function. History is immutable even
-- for service-role clients; corrections are additional events with a reason.
alter table public.shipments
  add column if not exists receiver_email text,
  add column if not exists eta timestamptz,
  add column if not exists origin_lat double precision check(origin_lat between -90 and 90),
  add column if not exists origin_lng double precision check(origin_lng between -180 and 180),
  add column if not exists destination_lat double precision check(destination_lat between -90 and 90),
  add column if not exists destination_lng double precision check(destination_lng between -180 and 180);

create or replace function private.protect_shipment_status() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status and current_setting('jms.tracking_write',true) is distinct from 'on' then
    raise exception 'Use append_tracking_event to change shipment status' using errcode='42501';
  end if;
  return new;
end $$;
create trigger protect_shipment_status before update of status on public.shipments
  for each row execute function private.protect_shipment_status();

create table public.rider_locations (
  shipment_id uuid primary key references public.shipments(id) on delete restrict,
  rider_id uuid not null references auth.users(id) on delete restrict,
  lat double precision not null check(lat between -90 and 90),
  lng double precision not null check(lng between -180 and 180),
  recorded_at timestamptz not null default now()
);
alter table public.rider_locations enable row level security;
revoke all on public.rider_locations from anon,authenticated;
grant select on public.rider_locations to authenticated;
create policy "shipment parties see active rider" on public.rider_locations for select to authenticated
  using (exists (select 1 from public.shipments s where s.id = shipment_id and s.status = 'out_for_delivery'));

create or replace function public.record_rider_location(p_shipment_id uuid,p_lat double precision,p_lng double precision)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_approved_rider() or not exists (
    select 1 from public.delivery_jobs j join public.shipments s on s.id=j.shipment_id
    where j.shipment_id=p_shipment_id and j.rider_id=auth.uid()
      and j.status='in_progress' and s.status='out_for_delivery'
  ) then raise exception 'No active delivery assignment' using errcode='42501'; end if;
  if p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'Invalid coordinates' using errcode='22023'; end if;
  insert into public.rider_locations(shipment_id,rider_id,lat,lng)
    values(p_shipment_id,auth.uid(),p_lat,p_lng)
    on conflict(shipment_id) do update set rider_id=excluded.rider_id,lat=excluded.lat,lng=excluded.lng,recorded_at=now();
end $$;
revoke all on function public.record_rider_location(uuid,double precision,double precision) from public,anon;
grant execute on function public.record_rider_location(uuid,double precision,double precision) to authenticated;

create table public.tracking_events (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments(id) on delete restrict,
  status text not null check (status in (
    'booked','collected','at_origin_hub','export_cleared','in_transit',
    'at_destination_hub','out_for_delivery','delivered','on_hold',
    'customs_hold','delivery_attempted','address_issue','damaged',
    'returned_to_sender','cancelled')),
  city text,
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  note text check (length(note) <= 1000),
  correction_of uuid references public.tracking_events(id),
  actor_id uuid references auth.users(id) on delete set null,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index tracking_events_shipment on public.tracking_events(shipment_id, occurred_at desc, id desc);
create or replace function private.protect_tracking_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_setting('jms.tracking_write',true) is distinct from 'on' then
    raise exception 'Use the tracking workflow to append events' using errcode='42501';
  end if;
  return new;
end $$;
create trigger protect_tracking_insert before insert on public.tracking_events
  for each row execute function private.protect_tracking_insert();
create trigger tracking_events_append_only before update or delete on public.tracking_events
  for each row execute function private.reject_mutation();
alter table public.tracking_events enable row level security;
revoke all on public.tracking_events from anon, authenticated;
grant select on public.tracking_events to authenticated;
create policy "shipment parties read tracking" on public.tracking_events for select to authenticated
  using (exists (select 1 from public.shipments s where s.id = shipment_id));

create table public.delivery_verifications (
  shipment_id uuid primary key references public.shipments(id) on delete restrict,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0 check (attempts between 0 and 5),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.delivery_verifications enable row level security;
revoke all on public.delivery_verifications from anon, authenticated;

create table public.proof_of_delivery (
  shipment_id uuid primary key references public.shipments(id) on delete restrict,
  event_id uuid not null unique references public.tracking_events(id) on delete restrict,
  verified_by uuid references auth.users(id) on delete set null,
  verification_method text not null check (verification_method in ('otp','signature','photo')),
  photo_path text,
  signature_path text,
  created_at timestamptz not null default now()
);
alter table public.proof_of_delivery enable row level security;
revoke all on public.proof_of_delivery from anon, authenticated;
grant select on public.proof_of_delivery to authenticated;
create policy "shipment parties read proof" on public.proof_of_delivery for select to authenticated
  using (exists (select 1 from public.shipments s where s.id = shipment_id));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values('shipment-media','shipment-media',false,5242880,array['image/jpeg','image/png','image/webp'])
  on conflict(id) do nothing;
create policy "shipment parties read media" on storage.objects for select to authenticated
  using (bucket_id='shipment-media' and split_part(name,'/',1) ~ '^[0-9a-f-]{36}$'
    and exists(select 1 from public.shipments s where s.id=split_part(name,'/',1)::uuid));
create policy "assigned rider uploads delivery media" on storage.objects for insert to authenticated
  with check (bucket_id='shipment-media' and split_part(name,'/',1) ~ '^[0-9a-f-]{36}$'
    and split_part(name,'/',2)=auth.uid()::text
    and private.is_approved_rider()
    and exists(select 1 from public.delivery_jobs j join public.shipments s on s.id=j.shipment_id
      where j.shipment_id=split_part(name,'/',1)::uuid and j.rider_id=auth.uid()
        and j.status='in_progress' and s.status='out_for_delivery'));
create policy "uploader removes unused delivery media" on storage.objects for delete to authenticated
  using(bucket_id='shipment-media' and split_part(name,'/',2)=auth.uid()::text
    and not exists(select 1 from public.proof_of_delivery p
      where p.photo_path=name or p.signature_path=name));

create table public.notification_templates (
  status text primary key,
  title text not null check (length(title) between 1 and 120),
  body text not null check (length(body) between 1 and 500),
  updated_at timestamptz not null default now()
);
insert into public.notification_templates(status,title,body) values
  ('booked','Shipment booked','Your JMS shipment has been booked.'),
  ('collected','Parcel collected','JMS has collected your parcel.'),
  ('at_origin_hub','At the origin hub','Your parcel has reached the origin hub.'),
  ('export_cleared','Export cleared','Your parcel has cleared export customs.'),
  ('in_transit','In transit','Your parcel is moving to its destination.'),
  ('at_destination_hub','At the destination hub','Your parcel has reached the destination hub.'),
  ('out_for_delivery','Out for delivery','Your parcel is out for delivery. Keep your delivery code ready.'),
  ('delivered','Delivered','Your parcel has been delivered.'),
  ('on_hold','Shipment on hold','Your shipment is on hold. JMS will contact you.'),
  ('customs_hold','Customs hold','Your shipment is held at customs.'),
  ('delivery_attempted','Delivery attempted','JMS attempted delivery. We will contact you.'),
  ('address_issue','Address help needed','JMS needs help with the delivery address.'),
  ('damaged','Shipment issue','Damage was recorded for your shipment.'),
  ('returned_to_sender','Returning to sender','Your shipment is returning to its sender.'),
  ('cancelled','Shipment cancelled','Your shipment has been cancelled.');
alter table public.notification_templates enable row level security;
revoke all on public.notification_templates from anon, authenticated;
grant select on public.notification_templates to authenticated;
create policy "signed in read templates" on public.notification_templates for select to authenticated using (true);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.tracking_events(id) on delete restrict,
  shipment_id uuid not null references public.shipments(id) on delete restrict,
  title text not null,
  body text not null,
  href text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique(user_id,event_id)
);
create index notifications_user on public.notifications(user_id, created_at desc);
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update(read_at) on public.notifications to authenticated;
create policy "own notifications read" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "own notifications mark read" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_key text not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index push_subscriptions_user on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
create policy "own push devices" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Durable delivery queue. A worker retries failures; a scan action also kicks it
-- immediately so the common path does not wait for the cron interval.
create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null unique references public.tracking_events(id) on delete restrict,
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  completed_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
alter table public.notification_outbox enable row level security;
revoke all on public.notification_outbox from anon, authenticated;
create table public.notification_deliveries (
  event_id uuid not null references public.tracking_events(id) on delete restrict,
  channel text not null check(channel in ('sms','email','push')),
  destination text not null,
  sent_at timestamptz not null default now(),
  primary key(event_id,channel,destination)
);
alter table public.notification_deliveries enable row level security;
revoke all on public.notification_deliveries from anon, authenticated;

create or replace function private.queue_tracking_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notification_outbox(event_id) values(new.id);
  return new;
end $$;
create trigger queue_tracking_notification after insert on public.tracking_events
  for each row execute function private.queue_tracking_notification();

create or replace function private.book_shipment_tracking() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'booked' then raise exception 'New shipments must start booked' using errcode='22023'; end if;
  perform set_config('jms.tracking_write','on',true);
  insert into public.tracking_events(shipment_id,status) values(new.id,'booked');
  perform set_config('jms.tracking_write','off',true);
  return new;
end $$;
create trigger book_shipment_tracking after insert on public.shipments
  for each row execute function private.book_shipment_tracking();

-- Only staff or an assigned, approved rider/partner may scan a parcel. A delivery
-- event must pass OTP verification first. The OTP itself is never returned by an RPC.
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
    select * into v_verify from public.delivery_verifications where shipment_id = s.id for update;
    if not found or v_verify.expires_at < now() or v_verify.attempts >= 5 then
      raise exception 'Delivery code expired or locked' using errcode = '22023';
    end if;
    if v_verify.code_hash <> extensions.crypt(coalesce(p_delivery_code,''), v_verify.code_hash) then
      update public.delivery_verifications set attempts = attempts + 1 where shipment_id = s.id;
      return null; -- commit the failed-attempt counter
    end if;
    update public.delivery_verifications set verified_at = now() where shipment_id = s.id;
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
      values(s.id,v_id,auth.uid(),'otp',p_photo_path,p_signature_path);
  end if;
  return v_id;
end $$;

create table public.delivery_code_outbox (
  event_id uuid primary key references public.tracking_events(id) on delete restrict,
  shipment_id uuid not null references public.shipments(id) on delete restrict,
  code text not null,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.delivery_code_outbox enable row level security;
revoke all on public.delivery_code_outbox from anon, authenticated;
revoke all on function public.append_tracking_event(uuid,text,text,text,text,uuid,text,text,text) from public,anon;
grant execute on function public.append_tracking_event(uuid,text,text,text,text,uuid,text,text,text) to authenticated;

-- Public view returns only status and city-level events. No contact, rider or POD data.
create or replace function public.get_public_tracking(p_tracking_id text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'tracking_id',s.tracking_id,'status',s.status,
    'origin_city',s.origin_city_id,'origin_country',split_part(s.tracking_id,'-',2),
    'destination_city',s.destination_city_id,'destination_country',split_part(s.tracking_id,'-',3),
    'eta',s.eta,'events',coalesce((select jsonb_agg(jsonb_build_object(
      'status',e.status,'city',e.city,'country',e.country_code,
      'occurred_at',e.occurred_at,'note',e.note) order by e.occurred_at,e.id)
      from public.tracking_events e where e.shipment_id=s.id),'[]'::jsonb))
  from public.shipments s where s.tracking_id = p_tracking_id limit 1;
$$;
revoke all on function public.get_public_tracking(text) from public;
grant execute on function public.get_public_tracking(text) to anon,authenticated;

-- Realtime is scoped through the same RLS policies as reads.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.tracking_events;
    alter publication supabase_realtime add table public.notifications;
    alter publication supabase_realtime add table public.rider_locations;
  end if;
end $$;
