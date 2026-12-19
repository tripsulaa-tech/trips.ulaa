-- =============================================================================
-- add_my_bookings.sql
-- =============================================================================
-- WHY: the customer page (/me) needs to show a signed-in customer their own trips,
-- payments and waitlist spots. Customers have NO direct access to enquiries, payments
-- or waitlist (see docs/CUSTOMER_LOGIN_SECURITY_AUDIT.md), and this keeps it that way.
-- Instead they call one function that returns ONLY rows whose email equals the email
-- of the signed-in, email-verified account.
--
-- SAFETY:
--   * The email comes from auth.users for auth.uid(), never from an argument, so a
--     caller cannot ask for someone else's bookings.
--   * An account whose email is not confirmed gets nothing.
--   * Anonymous callers get nothing (EXECUTE is revoked from anon and public).
--   * The only personal data returned is what the customer themselves gave us for their own
--     bookings (name, phone, email, age, city, emergency contact).
--   * Internal-only fields are left out: payment notes, UTR numbers, ownership,
--     follow-ups, third-party charges, sales data, other travellers' details.
--   * Soft-deleted rows are hidden.
--   * Read-only. Safe to re-run.
-- Does not touch any table, trigger or policy.
-- =============================================================================

create or replace function public.my_bookings()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'auth'
as $function$
declare
  v_email    text;
  v_bookings jsonb;
  v_waitlist jsonb;
begin
  if auth.uid() is null then
    return jsonb_build_object('bookings', '[]'::jsonb, 'waitlist', '[]'::jsonb);
  end if;

  select lower(btrim(u.email))
    into v_email
    from auth.users u
   where u.id = auth.uid()
     and u.email is not null
     and u.email_confirmed_at is not null;

  if v_email is null or v_email = '' then
    return jsonb_build_object('bookings', '[]'::jsonb, 'waitlist', '[]'::jsonb);
  end if;

  -- Real bookings only: a booking id is assigned once the first payment lands, so plain
  -- enquiries and closed leads (which the customer never booked) are not listed.
  select coalesce(jsonb_agg(b.row order by b.sort_date desc nulls last, b.created_at desc), '[]'::jsonb)
    into v_bookings
    from (
      select
        e.created_at,
        coalesce(ut.start_date, ct.trip_date, e.departure_date) as sort_date,
        jsonb_build_object(
          'id',               e.id,
          'booking_id',       e.booking_id,
          -- The details this customer gave our team for this booking (their own data).
          'full_name',         e.full_name,
          'phone',             e.phone,
          'email',             e.email,
          'age',               e.age,
          'city',              e.city,
          'emergency_contact', e.emergency_contact,
          'trip_id',          e.trip_id,
          'trip_title',       coalesce(ut.title, ct.title, e.trip_title),
          'trip_slug',        coalesce(ut.slug, ct.slug),
          'trip_kind',        case when ut.id is not null then 'upcoming'
                                   when ct.id is not null then 'completed'
                                   else 'unknown' end,
          'destination',      coalesce(ut.destination, ct.destination),
          'cover_image',      coalesce(ut.cover_image, ct.cover_image),
          'cover_image_crop', ut.cover_image_crop,
          'start_date',       coalesce(ut.start_date, ct.trip_date, e.departure_date),
          'end_date',         ut.end_date,
          'meeting_point',    ut.meeting_point,
          'meeting_time',     ut.meeting_time,
          'trip_status',      ut.status,
          'album_published',  coalesce(ct.is_published, false),
          'batch',            ct.batch,
          'package_type',     e.package_type,
          'group_size',       e.group_size,
          'journey_stage',    e.journey_stage,
          'booking_state',    e.booking_state,
          'is_no_show',       e.is_no_show,
          'total_amount',     e.total_amount,
          'amount_paid',      e.amount_paid,
          'refund_amount',    e.refund_amount,
          'balance_due_date', e.balance_due_date,
          'cancelled_at',     e.cancelled_at,
          'booked_on',        e.created_at,
          'payments', coalesce((
            select jsonb_agg(
                     jsonb_build_object(
                       'id',             p.id,
                       'amount',         p.amount,
                       'payment_type',   p.payment_type,
                       'payment_method', p.payment_method,
                       'status',         p.status,
                       'paid_at',        p.paid_at,
                       'invoice_number', p.invoice_number
                     )
                     order by p.paid_at desc, p.created_at desc
                   )
              from public.payments p
             where p.enquiry_id = e.id
          ), '[]'::jsonb)
        ) as row
      from public.enquiries e
      left join public.upcoming_trips  ut on ut.id = e.trip_id
      left join public.completed_trips ct on ct.id = e.trip_id
     where lower(btrim(e.email)) = v_email
       and e.deleted_at is null
       and e.booking_id is not null
    ) b;

  -- Waitlist spots that are still open (waiting, or an offer has been sent).
  select coalesce(jsonb_agg(w.row order by w.created_at), '[]'::jsonb)
    into v_waitlist
    from (
      select
        wl.created_at,
        jsonb_build_object(
          'id',           wl.id,
          'trip_id',      wl.trip_id,
          'trip_title',   coalesce(ut.title, wl.trip_title),
          'trip_slug',    ut.slug,
          'start_date',   ut.start_date,
          'cover_image',  ut.cover_image,
          'cover_image_crop', ut.cover_image_crop,
          'status',       wl.status,
          'offer_expiry', wl.offer_expiry,
          'joined_on',    wl.created_at,
          'position', (
            select count(*) + 1
              from public.waitlist o
             where o.trip_id = wl.trip_id
               and o.status in ('waiting', 'notified')
               and (o.created_at, o.id) < (wl.created_at, wl.id)
          )
        ) as row
      from public.waitlist wl
      left join public.upcoming_trips ut on ut.id = wl.trip_id
     where lower(btrim(wl.email)) = v_email
       and wl.status in ('waiting', 'notified')
    ) w;

  return jsonb_build_object('bookings', v_bookings, 'waitlist', v_waitlist);
end;
$function$;

revoke all on function public.my_bookings() from public, anon;
grant execute on function public.my_bookings() to authenticated;

comment on function public.my_bookings() is
  'Customer-facing: returns only the signed-in, email-verified user''s own bookings, payments and open waitlist spots. See add_my_bookings.sql.';
