-- Marketing CMS content (Phase 1A). Public, read-only for anonymous visitors: RLS
-- exposes active rows only. Staff editing policies arrive with the CMS admin (Phase 5);
-- until then rows are managed with the service role (Supabase Studio or seed.sql).
-- `placeholder = true` marks stand-in content that the site hides in production.

create table public.hero_slides (
  id text primary key,
  image text not null,
  alt text not null check (length(alt) > 0),
  eyebrow text not null,
  headline text not null,
  sub text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.partner_logos (
  id text primary key,
  name text not null,
  logo_url text,
  href text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.stats (
  id text primary key,
  value text not null,
  label text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.testimonials (
  id text primary key,
  quote text not null,
  author text not null,
  role text,
  location text,
  sort_order int not null default 0,
  -- Set only once the customer has given permission to publish.
  is_approved boolean not null default false,
  placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.faqs (
  id text primary key,
  question text not null,
  answer text not null,
  category text not null,
  featured boolean not null default false,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.blog_posts (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  excerpt text not null,
  category text not null,
  cover_image text not null,
  cover_alt text not null,
  body_mdx text,
  published_at date not null,
  read_minutes int not null check (read_minutes > 0),
  is_published boolean not null default false,
  placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Write-only from the server (service role). No anon or authenticated policies: the
-- tables are invisible to the public API.
create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email extensions.citext not null unique check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  source text not null default 'footer',
  consented_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.route_interest (
  id uuid primary key default gen_random_uuid(),
  email extensions.citext not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  origin_city text not null check (length(origin_city) between 1 and 120),
  destination_city text not null check (length(destination_city) between 1 and 120),
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (email, origin_city, destination_city)
);

do $$
declare t text;
begin
  foreach t in array array['hero_slides','partner_logos','stats','testimonials','faqs','blog_posts'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
  end loop;
  foreach t in array array['hero_slides','partner_logos','stats','testimonials','faqs','blog_posts','newsletter_subscribers','route_interest'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create policy "public reads active slides" on public.hero_slides for select to anon, authenticated using (is_active);
create policy "public reads active logos" on public.partner_logos for select to anon, authenticated using (is_active);
create policy "public reads active stats" on public.stats for select to anon, authenticated using (is_active);
create policy "public reads approved testimonials" on public.testimonials for select to anon, authenticated using (is_approved or placeholder);
create policy "public reads active faqs" on public.faqs for select to anon, authenticated using (is_active);
create policy "public reads published posts" on public.blog_posts for select to anon, authenticated using (is_published or placeholder);

create index hero_slides_sort on public.hero_slides (sort_order) where is_active;
create index blog_posts_published on public.blog_posts (published_at desc);
