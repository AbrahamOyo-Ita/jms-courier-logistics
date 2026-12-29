-- Phase 1B marketing pages: About (milestones, team), Careers (job openings), and the
-- write-only inboxes for the contact form and the business lead form.
-- Same conventions as 20261213010000_marketing_content.sql.

create table public.milestones (
  id text primary key,
  label text not null,
  title text not null,
  body text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.team_members (
  id text primary key,
  name text not null,
  role text not null,
  bio text not null,
  photo text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.job_openings (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  team text not null,
  location text not null,
  employment_type text not null,
  summary text not null,
  responsibilities text[] not null default '{}',
  requirements text[] not null default '{}',
  posted_at date not null default current_date,
  is_active boolean not null default true,
  placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Write-only from the server (service role); invisible to the public API.
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  topic text not null check (topic in ('sales', 'support', 'partnerships', 'media', 'other')),
  name text not null check (length(name) between 1 and 120),
  email extensions.citext not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text,
  tracking_id text,
  message text not null check (length(message) between 10 and 5000),
  routed_to text not null,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.business_leads (
  id uuid primary key default gen_random_uuid(),
  company text not null check (length(company) between 1 and 160),
  name text not null check (length(name) between 1 and 120),
  email extensions.citext not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text,
  monthly_volume text not null,
  lanes text,
  message text,
  created_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['milestones','team_members','job_openings'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
  end loop;
  foreach t in array array['milestones','team_members','job_openings','contact_messages','business_leads'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create policy "public reads active milestones" on public.milestones for select to anon, authenticated using (is_active);
create policy "public reads active team" on public.team_members for select to anon, authenticated using (is_active);
create policy "public reads active jobs" on public.job_openings for select to anon, authenticated using (is_active);
