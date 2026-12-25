-- Run BEFORE deploying the code.
alter table public.upcoming_trips add column if not exists filling_fast boolean not null default false;

create or replace function public.notify_new_enquiry()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'extensions', 'net'
as $function$
declare
  target_link text;
begin
  target_link := '/admin/enquiries?trip=' || coalesce(new.trip_id::text, 'unlinked')
                 || '&enquiry=' || new.id::text;

  insert into notifications (type, title, body, link)
  values (
    'new_enquiry',
    'New enquiry from ' || new.full_name,
    coalesce(new.trip_title, 'General enquiry') || ' · ' || new.email || coalesce(' · ' || substring(new.message from '\[((?:Passport|Leave)[^]]*)\]'), ''),
    target_link
  );

  begin
    perform net.http_post(
      url := 'https://wyxijpnrrozidcpwefdd.supabase.co/functions/v1/send-push',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (
          select decrypted_secret from vault.decrypted_secrets
          where name = 'edge_function_secret' limit 1
        )
      ),
      body := jsonb_build_object(
        'title', 'New enquiry from ' || new.full_name,
        'body', coalesce(new.trip_title, 'General enquiry') || ' · ' || new.email || coalesce(' · ' || substring(new.message from '\[((?:Passport|Leave)[^]]*)\]'), ''),
        'link', target_link
      )
    );
  exception when others then
    raise warning 'send-push call failed: %', sqlerrm;
  end;

  return new;
end;
$function$;
