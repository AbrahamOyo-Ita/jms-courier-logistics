-- The live map on the public site (globe and coverage map), edited at /admin/live-map.
-- One row holds the whole map, so a save is all or nothing. Bookable routes are not stored
-- here: they always come from public.routes. The app validates `config`
-- (src/lib/network/live-map.ts); the size check stops a runaway write.

create table public.live_map_settings (
  id text primary key default 'site' check (id = 'site'),
  config jsonb not null check (jsonb_typeof(config) = 'object' and pg_column_size(config) <= 200000),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.live_map_settings enable row level security;
-- Staff write through the server (service role), after a role check, with an audit entry.
revoke all on public.live_map_settings from anon, authenticated;
grant select (id, config) on public.live_map_settings to anon, authenticated;
create policy "public reads the live map" on public.live_map_settings for select to anon, authenticated using (true);
