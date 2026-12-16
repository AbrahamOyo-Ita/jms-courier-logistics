-- Passenger transport (PART D): new roles and the operator organisation kind.
-- Enum values are added in their own migration because Postgres cannot use a new enum
-- value in the same transaction that adds it.

alter type public.app_role add value if not exists 'transport_manager';
alter type public.app_role add value if not exists 'road_transport_manager';
alter type public.app_role add value if not exists 'sea_transport_manager';
alter type public.app_role add value if not exists 'air_transport_manager';
alter type public.app_role add value if not exists 'logistics_manager';
alter type public.app_role add value if not exists 'dispatch_officer';
alter type public.app_role add value if not exists 'driver';
alter type public.app_role add value if not exists 'transport_partner_admin';
alter type public.app_role add value if not exists 'transport_partner_staff';

alter type public.org_kind add value if not exists 'transport_operator';
