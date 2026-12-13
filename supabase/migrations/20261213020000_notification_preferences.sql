-- Per-user, per-portal notification preferences. Required security, OTP, receipt and
-- legal groups are enforced by the application schema as well as being persisted here.
create table public.notification_preferences (
  user_id uuid not null references auth.users (id) on delete cascade,
  portal text not null check (portal in ('app', 'biz', 'rider', 'partner', 'admin')),
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, portal)
);

create trigger set_notification_preferences_updated_at
  before update on public.notification_preferences
  for each row execute function private.set_updated_at();

alter table public.notification_preferences enable row level security;

create policy "Users can read their own notification preferences"
  on public.notification_preferences
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own notification preferences"
  on public.notification_preferences
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own notification preferences"
  on public.notification_preferences
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update on public.notification_preferences to authenticated;
grant all on public.notification_preferences to service_role;
revoke all on public.notification_preferences from anon;
