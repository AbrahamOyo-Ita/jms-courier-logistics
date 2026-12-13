-- JMS baseline (Phase 0).
-- Extensions, the role enum (CLAUDE.md §A7) and shared helpers. Domain tables
-- arrive in Phase 2 (auth, roles, RLS) and Phase 3 (routes, pricing, shipments).
-- Every table added later MUST `enable row level security` (A4).

create extension if not exists pgcrypto with schema extensions;
create extension if not exists citext with schema extensions;

-- Helpers that RLS policies call live in a schema that is not exposed over the API.
create schema if not exists private;
revoke all on schema private from anon, authenticated;

create type public.app_role as enum (
  'customer',
  'merchant_owner',
  'merchant_staff',
  'rider',
  'partner_admin',
  'partner_staff',
  'super_admin',
  'country_admin',
  'office_manager',
  'operations_manager',
  'finance_officer',
  'support_agent',
  'partner_manager'
);

-- Keeps updated_at current. Attach with:
--   create trigger set_updated_at before update on <table>
--   for each row execute function private.set_updated_at();
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Rejects UPDATE and DELETE. Used for append-only tables: tracking_events (A5 rule 4),
-- ledger_entries (rule 7) and audit_log (rule 11).
create or replace function private.reject_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% on %.% is not allowed: this table is append-only', tg_op, tg_table_schema, tg_table_name
    using errcode = 'insufficient_privilege';
end;
$$;
