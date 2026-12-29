-- Prohibited and restricted goods (CLAUDE.md §A5 rule 10). One row per category; the
-- same rows drive booking screening (src/lib/screening/screen.ts) and the public
-- /legal/prohibited-items page. Severity: 'prohibited' blocks the booking before
-- payment, 'restricted' flags it for staff review (BUILD_PROMPT "block or review").
-- Seed rows come from src/lib/screening/prohibited-items.json via
-- scripts/build-prohibited-seed.mjs (supabase/seed-prohibited.sql) and are a draft
-- (placeholder = true) until JMS reviews the list.
-- Same conventions as 20261213010000_marketing_content.sql.

create table public.prohibited_items (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category text not null check (length(category) between 1 and 160),
  severity text not null check (severity in ('prohibited', 'restricted')),
  items text[] not null default '{}',
  keywords text[] not null check (cardinality(keywords) > 0),
  exceptions text[] not null default '{}',
  note text not null default '',
  -- ISO 3166-1 alpha-2 codes this row applies to; null means every country.
  -- Route-level overrides arrive with the routes table (Phase 3).
  country_codes text[],
  sort_order int not null default 0,
  is_active boolean not null default true,
  placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at before update on public.prohibited_items
  for each row execute function private.set_updated_at();

alter table public.prohibited_items enable row level security;

-- Public read of active rows: customers see the list and the browser runs the same
-- screening the server runs. Writes go through the service role (admin, Phase 7).
create policy "public reads active prohibited items" on public.prohibited_items
  for select to anon, authenticated using (is_active);

create index prohibited_items_sort on public.prohibited_items (severity, sort_order) where is_active;
