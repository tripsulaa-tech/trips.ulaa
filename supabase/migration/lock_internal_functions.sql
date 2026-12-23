-- Internal game helpers and the invoice counter must not be callable through /rpc.
-- The game's own functions still call the helpers, because they run as the owner.
-- Safe to run again; run it again after any later game migration.
do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.prosecdef
       and (p.proname like '\_ya\_%' or p.proname like '\_ft\_%' or p.proname like '\_sw\_%')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', r.sig);
  end loop;

  for r in
    select p.oid::regprocedure as sig
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname = 'next_invoice_generator_number'
  loop
    execute format('revoke execute on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end;
$$;

notify pgrst, 'reload schema';
