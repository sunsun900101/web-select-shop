-- Read-only audit: run in the Supabase SQL Editor and review ALL exposed tables.
select n.nspname as schema, c.relname as table_name, c.relrowsecurity as rls_enabled,
       c.relforcerowsecurity as force_rls
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind in ('r','p') order by 1,2;
select schemaname,tablename,policyname,roles,cmd,qual,with_check
from pg_policies where schemaname='public' order by tablename,policyname;
select table_schema,table_name,grantee,privilege_type
from information_schema.role_table_grants where table_schema='public'
and grantee in ('anon','authenticated','PUBLIC') order by table_name,grantee;
select n.nspname,p.proname,p.prosecdef,p.proconfig,p.proacl
from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';
