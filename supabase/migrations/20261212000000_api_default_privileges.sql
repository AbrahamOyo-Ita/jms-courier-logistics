-- Data API access for the tables, sequences and functions created by the migrations after
-- this one. It must run first: default privileges only apply to objects created later.
--
-- Older Supabase projects granted these automatically. Newer projects don't, so without
-- this even the service role gets "permission denied" on every table. Access is still
-- decided by Row Level Security (enabled on every table) and by the explicit revokes in
-- later migrations. TRUNCATE is removed because the API roles never need it and it skips RLS.
alter default privileges for role postgres in schema public
  revoke truncate on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant usage, select on sequences to anon, authenticated, service_role;

-- anon and authenticated keep Postgres's standard EXECUTE through PUBLIC, so a later
-- "revoke ... from public" on a function really does close it to them.
alter default privileges for role postgres in schema public
  grant execute on functions to service_role;
