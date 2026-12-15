-- Rewrites every stored image URL from Supabase Storage to the Cloudflare image domain.
--
--   from: https://<any-project>.supabase.co/storage/v1/object/public/ulaa/<path>
--   to:   https://ulaa-images.ulaatrips-img.workers.dev/<path>
--
-- It scans EVERY text / varchar / json / jsonb / text[] column in the public schema, so it
-- also covers images embedded in JSON content (home page, about page, itineraries, etc.).
--
-- HOW TO RUN (Supabase dashboard > SQL Editor, on the project the site now uses):
--   1. Run it as-is. dry_run is true, so it only REPORTS what it would change.
--   2. Check the notices. Change dry_run to false and run it again to apply.
--   3. Run it once more with dry_run = true. It should report 0 rows: that is your proof.
--
-- Run it only AFTER the files are copied to R2 and the new site build is live
-- (see cloudflare/image-worker/README.md). It is safe to re-run.

do $$
declare
  dry_run   boolean := true;
  new_base  text    := 'https://ulaa-images.ulaatrips-img.workers.dev/';
  pat       text    := 'https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/ulaa/';

  r         record;
  cond      text;
  upd       text;
  n         bigint;
  grand     bigint := 0;
begin
  -- Don't fire notification / audit triggers for what is only a URL swap.
  if not dry_run then
    begin
      perform set_config('session_replication_role', 'replica', true);
    exception when others then
      raise notice 'Could not disable triggers (%), continuing with triggers enabled.', sqlerrm;
    end;
  end if;

  for r in
    select c.table_name, c.column_name, c.data_type, c.udt_name
    from information_schema.columns c
    join information_schema.tables t
      on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
    where c.table_schema = 'public'
      and c.is_generated = 'NEVER'
      and (
        c.data_type in ('text', 'character varying', 'json', 'jsonb')
        or c.udt_name in ('_text', '_varchar')
      )
    order by c.table_name, c.ordinal_position
  loop
    if r.data_type in ('text', 'character varying') then
      cond := format('%I ~ %L', r.column_name, pat);
      upd  := format('%I = regexp_replace(%I, %L, %L, ''g'')', r.column_name, r.column_name, pat, new_base);
    elsif r.data_type = 'jsonb' then
      cond := format('%I::text ~ %L', r.column_name, pat);
      upd  := format('%I = regexp_replace(%I::text, %L, %L, ''g'')::jsonb', r.column_name, r.column_name, pat, new_base);
    elsif r.data_type = 'json' then
      cond := format('%I::text ~ %L', r.column_name, pat);
      upd  := format('%I = regexp_replace(%I::text, %L, %L, ''g'')::json', r.column_name, r.column_name, pat, new_base);
    else -- text[] / varchar[]
      cond := format('array_to_string(%I, chr(1)) ~ %L', r.column_name, pat);
      upd  := format(
        '%I = (select array_agg(regexp_replace(e, %L, %L, ''g'') order by ord) from unnest(%I) with ordinality as u(e, ord))',
        r.column_name, pat, new_base, r.column_name);
    end if;

    execute format('select count(*) from public.%I where %s', r.table_name, cond) into n;
    if n > 0 then
      raise notice '% rows in %.% (%)', n, r.table_name, r.column_name, r.data_type;
      grand := grand + n;
      if not dry_run then
        execute format('update public.%I set %s where %s', r.table_name, upd, cond);
      end if;
    end if;
  end loop;

  raise notice '%: % row(s) %', case when dry_run then 'DRY RUN' else 'DONE' end, grand,
    case when dry_run then 'would be rewritten. Set dry_run := false to apply.' else 'rewritten.' end;
end
$$;
