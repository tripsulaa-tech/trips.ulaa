-- Read-only check of what the API exposes. Changes nothing.
select 'table without row security' as problem, c.relname::text as item
  from pg_class c
 where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity
union all
select 'any signed-in user has access', tablename || ' : ' || policyname
  from pg_policies
 where schemaname in ('public', 'storage')
   and (coalesce(qual, '') ~ 'auth\.role\(\)' or coalesce(with_check, '') ~ 'auth\.role\(\)')
union all
select 'anyone can change data', tablename || ' : ' || policyname
  from pg_policies
 where schemaname = 'public' and cmd <> 'SELECT'
   and (qual = 'true' or with_check = 'true')
   and roles && array['public', 'anon']::name[]
   and not (cmd = 'INSERT' and tablename in ('enquiries', 'waitlist'))
union all
select 'view skips row security', c.relname::text
  from pg_class c
 where c.relnamespace = 'public'::regnamespace and c.relkind = 'v'
   and has_table_privilege('anon', c.oid, 'select')
   and not coalesce(c.reloptions::text, '') ~ 'security_invoker=(true|on)'
union all
select 'internal function is callable', p.oid::regprocedure::text
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace and p.prosecdef
   and p.proname like '\_%'
   and has_function_privilege('anon', p.oid, 'execute')
 order by 1, 2;
