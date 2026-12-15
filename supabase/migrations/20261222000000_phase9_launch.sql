-- Phase 9: launch hardening.
-- Offices become editable by staff (/admin/settings/offices), so the public network pages,
-- hub tools and staff scopes all read one list. The original seed stays as the fallback.

alter table public.offices
  add column if not exists slug text,
  add column if not exists approximate_location boolean not null default false,
  add column if not exists placeholder boolean not null default false,
  add column if not exists updated_at timestamptz not null default now();

update public.offices set slug = 'calabar', approximate_location = true, placeholder = true
  where id = 'calabar-head-office' and slug is null;
update public.offices set slug = id where slug is null;

alter table public.offices
  alter column slug set not null,
  add constraint offices_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
create unique index if not exists offices_slug_key on public.offices (slug);

create trigger offices_updated_at before update on public.offices
  for each row execute function private.set_updated_at();

-- Staff scopes point at real offices from now on.
alter table public.staff_invites
  add constraint staff_invites_office_fk foreign key (office_id) references public.offices(id) not valid;
