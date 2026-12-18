-- Handed Local: give the server's secret key (service_role) access to the app's tables.
--
-- Newer Supabase projects don't grant table access to service_role
-- automatically, so the payment routes failed with
-- "permission denied for table sellers". The secret key never reaches the
-- browser; only the server routes in src/app/api use it.

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
