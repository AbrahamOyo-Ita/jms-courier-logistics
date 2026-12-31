-- Website content managed from the dashboard: the wording of every public page, a few
-- site-wide settings, and fuller job openings. The words a page launched with stay in the
-- code; a row here is a change to one of them, so an empty table is the site as it was built.

create table public.page_texts (
  page text not null check (page ~ '^[a-z0-9]+([/-][a-z0-9]+)*$' and length(page) <= 120),
  -- The words as they were built, which is also how the page finds them.
  original text not null check (length(original) between 1 and 6000),
  original_hash text generated always as (md5(original)) stored,
  value text not null check (length(value) <= 6000),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (page, original_hash)
);
alter table public.page_texts enable row level security;
-- Staff write through the server (service role), after a role check, with an audit entry.
revoke all on public.page_texts from anon, authenticated;
grant select (page, original, value) on public.page_texts to anon, authenticated;
create policy "public reads page texts" on public.page_texts for select to anon, authenticated using (true);

create table public.site_settings (
  key text primary key check (key in ('price_examples', 'contact', 'search')),
  value jsonb not null check (jsonb_typeof(value) = 'object' and pg_column_size(value) <= 20000),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;
revoke all on public.site_settings from anon, authenticated;
grant select (key, value) on public.site_settings to anon, authenticated;
create policy "public reads site settings" on public.site_settings for select to anon, authenticated using (true);

-- Job openings: what applicants ask first, and what Google needs to list the job.
alter table public.job_openings
  add column city text,
  add column country_code char(2),
  add column work_mode text not null default 'on_site' check (work_mode in ('on_site', 'hybrid', 'remote')),
  add column salary text,
  add column benefits text[] not null default '{}',
  add column openings int not null default 1 check (openings between 1 and 500),
  add column closes_at date,
  add column apply_email text check (apply_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');

-- A job past its closing date leaves the site by itself.
drop policy "public reads active jobs" on public.job_openings;
create policy "public reads active jobs" on public.job_openings for select to anon, authenticated
  using (is_active and (closes_at is null or closes_at >= (now() at time zone 'Africa/Lagos')::date));
