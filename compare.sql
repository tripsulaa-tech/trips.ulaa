select 'rows' as k, table_name as n,
  (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', table_name), false, true, '')))[1]::text as v
from information_schema.tables where table_schema='public' and table_type='BASE TABLE'
union all
select 'hash', table_name,
  (xpath('/row/h/text()', query_to_xml(format('select md5(coalesce(string_agg(t::text, '''' order by t::text), '''')) as h from public.%I t', table_name), false, true, '')))[1]::text
from information_schema.tables where table_schema='public' and table_type='BASE TABLE'
union all
select 'cols', table_name, string_agg(column_name||':'||data_type, ',' order by column_name)
from information_schema.columns where table_schema='public' group by table_name
union all
select 'auth_users', '', count(*)::text from auth.users
union all
select 'storage', bucket_id, count(*)::text from storage.objects group by bucket_id
order by 1, 2;
