// Checks a Turnstile token and records a short-lived pass for the caller's IP.
//   supabase secrets set TURNSTILE_SECRET_KEY=...
//   supabase functions deploy verify-captcha
import { createClient } from 'npm:@supabase/supabase-js@2';

const ALLOWED_ORIGINS = new Set([
  'https://www.ulaatrips.com',
  'https://ulaatrips.com',
  'http://localhost:5173',
]);

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') ?? '';
  const headers = {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.has(origin) ? origin : 'https://www.ulaatrips.com',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    Vary: 'Origin',
  };
  const reply = (status: number, ok: boolean, pass?: string) =>
    new Response(JSON.stringify({ ok, pass }), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return reply(405, false);

  const secret = Deno.env.get('TURNSTILE_SECRET_KEY');
  if (!secret) return reply(500, false);

  const body = await req.json().catch(() => null);
  if (typeof body?.failure === 'string') {
    console.warn('captcha failed in browser:', body.failure.slice(0, 80), req.headers.get('user-agent')?.slice(0, 200));
    return reply(200, false);
  }
  const token = body?.token;
  if (typeof token !== 'string' || !token || token.length > 2048) return reply(400, false);

  // Same order as the database trigger, so both see the same address.
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim();
  if (!ip) return reply(400, false);

  const check = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token, remoteip: ip }),
  });
  const result = await check.json();
  if (result.success !== true) {
    console.warn('captcha rejected:', result['error-codes']);
    return reply(403, false);
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { error } = await admin.rpc('grant_captcha_pass', { p_ip: ip });
  if (error) {
    console.error('grant_captcha_pass failed:', error.message);
    return reply(500, false);
  }
  // Ticket travels with the insert, so a changed IP no longer matters. If the
  // SQL for it isn't installed yet, the IP pass above still applies.
  const ticket = await admin.rpc('grant_captcha_ticket');
  if (ticket.error) console.error('grant_captcha_ticket failed:', ticket.error.message);
  return reply(200, true, ticket.data ?? undefined);
});
