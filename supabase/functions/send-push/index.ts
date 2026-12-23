// supabase/functions/send-push/index.ts
//
// Deploy with:  supabase functions deploy send-push --no-verify-jwt
// Then set secrets:
//   supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@ulaa.app EDGE_FUNCTION_SECRET=...
//
// Called by the DB trigger (notify_new_enquiry) with a JSON body:
//   { "title": "...", "body": "...", "link": "/admin/enquiries" }

import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY')!;
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY')!;
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com';
const EDGE_FUNCTION_SECRET = Deno.env.get('EDGE_FUNCTION_SECRET')!;

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

const supabaseAdmin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

Deno.serve(async (req) => {
  // Simple shared-secret check — the DB trigger sends this header.
  const authHeader = req.headers.get('Authorization');
  if (!EDGE_FUNCTION_SECRET || authHeader !== `Bearer ${EDGE_FUNCTION_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  let payload: { title: string; body: string; link?: string };
  try {
    payload = await req.json();
  } catch {
    return new Response('Invalid JSON body', { status: 400 });
  }

  if (!payload.title) {
    return new Response('Missing "title" field', { status: 400 });
  }

  // Only devices belonging to people currently on the staff list get notifications:
  // they contain traveller names and contact details.
  const { data: allSubs, error } = await supabaseAdmin.from('push_subscriptions').select('*');
  const { data: staff, error: staffError } = await supabaseAdmin.from('admins').select('user_id, role');
  // Who this alert is for is recorded on its in-app notification (see
  // add_notification_audience_and_cleanup.sql).
  const { data: note, error: noteError } = await supabaseAdmin
    .from('notifications')
    .select('type, recipient')
    .eq('title', payload.title)
    .eq('link', payload.link ?? '')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const dbError = error ?? staffError ?? noteError;
  if (dbError) {
    return new Response(`DB error: ${dbError.message}`, { status: 500 });
  }
  // Admins get everything except alerts addressed to one salesperson (follow-ups
  // reach both). A salesperson gets only what is addressed to them.
  const adminToo = !note?.recipient || String(note.type).endsWith('follow_up_due');
  const staffIds = new Set(
    (staff ?? [])
      .filter((a) => a.user_id === note?.recipient || (adminToo && a.role === 'admin'))
      .map((a) => a.user_id)
  );
  const subs = (allSubs ?? []).filter((s) => staffIds.has(s.admin_id));
  if (subs.length === 0) {
    return new Response(JSON.stringify({ sent: 0, note: 'No subscriptions yet' }), { status: 200 });
  }

  const results = await Promise.allSettled(
    subs.map((s) =>
      webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title: payload.title, body: payload.body, link: payload.link ?? '/admin' })
      )
    )
  );

  // Clean up subscriptions that are no longer valid (410 Gone / 404 Not Found).
  const stale: string[] = [];
  results.forEach((result, i) => {
    if (result.status === 'rejected') {
      const statusCode = result.reason?.statusCode;
      if (statusCode === 410 || statusCode === 404) stale.push(subs[i].id);
    }
  });
  if (stale.length > 0) {
    await supabaseAdmin.from('push_subscriptions').delete().in('id', stale);
  }

  const sent = results.filter((r) => r.status === 'fulfilled').length;
  return new Response(JSON.stringify({ sent, failed: results.length - sent, cleaned: stale.length }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
