-- Persist the in-app notification centre and encrypted Web Push subscription keys.
-- Both tables are scoped to one authenticated user. Provider writes and push sends
-- run from trusted server code using the Supabase service role.

create table public.in_app_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  portal text not null check (portal in ('app', 'biz', 'rider', 'partner', 'admin')),
  event_type text not null,
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 500),
  deep_link text not null check (
    deep_link like '/%'
    and deep_link not like '//%'
    and deep_link not like '%://%'
  ),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index in_app_notifications_user_portal_created_idx
  on public.in_app_notifications (user_id, portal, created_at desc);
create index in_app_notifications_unread_idx
  on public.in_app_notifications (user_id, portal, created_at desc)
  where read_at is null;

alter table public.in_app_notifications enable row level security;

create policy "Users can read their own in-app notifications"
  on public.in_app_notifications
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can mark their own in-app notifications read"
  on public.in_app_notifications
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select on public.in_app_notifications to authenticated;
grant update (read_at) on public.in_app_notifications to authenticated;
grant all on public.in_app_notifications to service_role;
revoke all on public.in_app_notifications from anon;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  portal text not null check (portal in ('app', 'biz', 'rider', 'partner', 'admin')),
  endpoint text not null unique check (
    char_length(endpoint) <= 2048
    and endpoint like 'https://%'
  ),
  p256dh text not null check (char_length(p256dh) between 16 and 256),
  auth text not null check (char_length(auth) between 8 and 128),
  expiration_time bigint,
  user_agent text check (user_agent is null or char_length(user_agent) <= 512),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index push_subscriptions_user_portal_idx
  on public.push_subscriptions (user_id, portal);

create trigger set_push_subscriptions_updated_at
  before update on public.push_subscriptions
  for each row execute function private.set_updated_at();

alter table public.push_subscriptions enable row level security;

create policy "Users can read their own push subscriptions"
  on public.push_subscriptions
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own push subscriptions"
  on public.push_subscriptions
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own push subscriptions"
  on public.push_subscriptions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can remove their own push subscriptions"
  on public.push_subscriptions
  for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;
revoke all on public.push_subscriptions from anon;
