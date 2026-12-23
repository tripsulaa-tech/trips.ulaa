// Ulaa image service (Cloudflare Worker + R2)
//
//   GET  /<path>            public, cached for a year (paths are timestamped, so URLs are immutable)
//   PUT  /<path>            admin only: store an image
//   POST /_api/delete       admin only: { "paths": ["a/b.webp", ...] }
//   POST /_api/move         admin only: { "from": "a/b.webp", "to": "c/d.webp" }
//
// "Admin" is decided by the database: the caller's Supabase access token is passed to
// public.is_admin(), so the admin allowlist and MFA rules stay in one place.

const API_PREFIX = '_api/';
const MAX_BYTES = 25 * 1024 * 1024;
const IMMUTABLE = 'public, max-age=31536000, immutable';
const ADMIN_TTL_MS = 60_000;
// Signed-in customers may store ONE small profile photo each, only under avatars/<their user id>/.
const AVATAR_PREFIX = 'avatars/';
const AVATAR_MAX_BYTES = 150 * 1024;
const AVATAR_TYPES = new Set(['image/webp', 'image/jpeg', 'image/png']);

const ALLOWED_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/svg+xml',
]);
const TYPE_BY_EXT = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
  gif: 'image/gif', avif: 'image/avif', svg: 'image/svg+xml',
};

const adminUntil = new Map(); // access token -> expiry (ms). Saves a DB call per upload in a batch.

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export default {
  async fetch(request, env, ctx) {
    try {
      return await route(request, env, ctx);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status, request, env);
      console.error(err);
      return json({ error: 'Internal error' }, 500, request, env);
    }
  },
};

async function route(request, env, ctx) {
  const url = new URL(request.url);
  const { method } = request;

  if (method === 'OPTIONS') return preflight(request, env);

  // Uploads, deletes and moves are limited per IP, before any call to the database.
  if ((method === 'PUT' || method === 'POST') && env.WRITE_LIMITER) {
    const { success } = await env.WRITE_LIMITER.limit({ key: request.headers.get('CF-Connecting-IP') || 'unknown' });
    if (!success) throw new HttpError(429, 'Too many requests. Please wait a minute and try again.');
  }

  const key = keyFromPath(url.pathname);

  if (key === '') {
    if (method === 'GET' || method === 'HEAD') return new Response('Ulaa images', { status: 200 });
    throw new HttpError(405, 'Method not allowed');
  }

  if (key.startsWith(API_PREFIX)) {
    if (method !== 'POST') throw new HttpError(405, 'Method not allowed');
    if (key === `${API_PREFIX}avatar-delete`) return deleteAvatar(request, env, ctx);
    await requireAdmin(request, env);
    if (key === `${API_PREFIX}delete`) return deleteObjects(request, env, ctx);
    if (key === `${API_PREFIX}move`) return moveObject(request, env, ctx);
    throw new HttpError(404, 'Unknown endpoint');
  }

  if (method === 'GET' || method === 'HEAD') return serve(request, env, ctx, url, key);
  if (method === 'PUT') {
    if (key.startsWith(AVATAR_PREFIX)) return putAvatar(request, env, ctx, url, key);
    await requireAdmin(request, env);
    return putObject(request, env, ctx, url, key);
  }
  throw new HttpError(405, 'Method not allowed');
}

// ---------------------------------------------------------------- reads

async function serve(request, env, ctx, url, key) {
  const cache = caches.default;
  const cacheKey = new Request(`${url.origin}${url.pathname}`, { method: 'GET' });

  let response = await cache.match(cacheKey);
  if (!response) {
    const object = await env.BUCKET.get(key);
    if (!object) {
      const miss = new Response('Not found', {
        status: 404,
        headers: { 'Cache-Control': 'public, max-age=60', ...readHeaders() },
      });
      ctx.waitUntil(cache.put(cacheKey, miss.clone()));
      return miss;
    }
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    if (!headers.get('Content-Type') || headers.get('Content-Type') === 'application/octet-stream') {
      headers.set('Content-Type', TYPE_BY_EXT[extension(key)] || 'application/octet-stream');
    }
    headers.set('ETag', object.httpEtag);
    headers.set('Cache-Control', IMMUTABLE);
    for (const [name, value] of Object.entries(readHeaders())) headers.set(name, value);
    if (headers.get('Content-Type') === 'image/svg+xml') {
      // An SVG opened directly must not be able to run script.
      headers.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
    }
    response = new Response(object.body, { headers });
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
}

function readHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'X-Content-Type-Options': 'nosniff',
  };
}

// ---------------------------------------------------------------- writes

async function putObject(request, env, ctx, url, key) {
  const contentType = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_TYPES.has(contentType)) throw new HttpError(415, 'Only image files can be uploaded');

  const declared = Number(request.headers.get('Content-Length'));
  let body = request.body;
  if (declared > MAX_BYTES) throw new HttpError(413, 'Image is too large');
  if (!declared) {
    const buffer = await request.arrayBuffer();
    if (buffer.byteLength > MAX_BYTES) throw new HttpError(413, 'Image is too large');
    body = buffer;
  }
  if (!body) throw new HttpError(400, 'Empty upload');

  await env.BUCKET.put(key, body, {
    httpMetadata: { contentType, cacheControl: IMMUTABLE },
  });
  ctx.waitUntil(caches.default.delete(new Request(`${url.origin}${url.pathname}`)));
  return json({ ok: true, key }, 200, request, env);
}

async function putAvatar(request, env, ctx, url, key) {
  const uid = await requireCustomer(request, env);
  if (!key.startsWith(`${AVATAR_PREFIX}${uid}/`) || key.split('/').length !== 3) throw new HttpError(403, 'Not your photo');
  const contentType = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (!AVATAR_TYPES.has(contentType)) throw new HttpError(415, 'Use a JPEG, PNG or WebP photo');
  const buffer = await request.arrayBuffer();
  if (buffer.byteLength === 0) throw new HttpError(400, 'Empty upload');
  if (buffer.byteLength > AVATAR_MAX_BYTES) throw new HttpError(413, 'Photo is too large');
  await env.BUCKET.put(key, buffer, { httpMetadata: { contentType, cacheControl: IMMUTABLE } });
  ctx.waitUntil(caches.default.delete(new Request(`${url.origin}${url.pathname}`)));
  return json({ ok: true, key }, 200, request, env);
}

async function deleteAvatar(request, env, ctx) {
  const uid = await requireCustomer(request, env);
  const body = await readJson(request);
  const key = validKey(body.path);
  if (!key.startsWith(`${AVATAR_PREFIX}${uid}/`)) throw new HttpError(403, 'Not your photo');
  await env.BUCKET.delete(key);
  const origin = new URL(request.url).origin;
  ctx.waitUntil(caches.default.delete(new Request(`${origin}/${encodeKey(key)}`)));
  return json({ ok: true }, 200, request, env);
}

async function deleteObjects(request, env, ctx) {
  const body = await readJson(request);
  const paths = Array.isArray(body.paths) ? body.paths : null;
  if (!paths || paths.length === 0 || paths.length > 100) throw new HttpError(400, 'Expected 1-100 paths');
  const keys = paths.map(validKey);
  await env.BUCKET.delete(keys);
  const origin = new URL(request.url).origin;
  for (const key of keys) ctx.waitUntil(caches.default.delete(new Request(`${origin}/${encodeKey(key)}`)));
  return json({ ok: true, deleted: keys.length }, 200, request, env);
}

async function moveObject(request, env, ctx) {
  const body = await readJson(request);
  const from = validKey(body.from);
  const to = validKey(body.to);
  if (from === to) return json({ ok: true }, 200, request, env);

  const source = await env.BUCKET.get(from);
  if (!source) throw new HttpError(404, 'Source image not found');
  await env.BUCKET.put(to, source.body, { httpMetadata: source.httpMetadata });
  await env.BUCKET.delete(from);
  const origin = new URL(request.url).origin;
  ctx.waitUntil(caches.default.delete(new Request(`${origin}/${encodeKey(from)}`)));
  ctx.waitUntil(caches.default.delete(new Request(`${origin}/${encodeKey(to)}`)));
  return json({ ok: true }, 200, request, env);
}

// ---------------------------------------------------------------- auth

async function requireAdmin(request, env) {
  const match = /^Bearer\s+(.+)$/i.exec(request.headers.get('Authorization') || '');
  if (!match) throw new HttpError(401, 'Sign in required');
  const token = match[1];

  const now = Date.now();
  if ((adminUntil.get(token) || 0) > now) return;

  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/is_admin`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: '{}',
  });
  if (res.status === 401 || res.status === 403) throw new HttpError(401, 'Session expired, sign in again');
  if (!res.ok) throw new HttpError(502, 'Could not verify admin access');
  if ((await res.json()) !== true) throw new HttpError(403, 'Admins only');

  if (adminUntil.size > 200) {
    for (const [t, until] of adminUntil) if (until <= now) adminUntil.delete(t);
  }
  adminUntil.set(token, now + ADMIN_TTL_MS);
}

/** Asks Supabase who the bearer token belongs to and returns that user's id. */
async function requireCustomer(request, env) {
  const match = /^Bearer\s+(.+)$/i.exec(request.headers.get('Authorization') || '');
  if (!match) throw new HttpError(401, 'Sign in required');
  const res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${match[1]}` },
  });
  if (res.status === 401 || res.status === 403) throw new HttpError(401, 'Session expired, sign in again');
  if (!res.ok) throw new HttpError(502, 'Could not verify your sign-in');
  const user = await res.json();
  if (!user || typeof user.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(user.id)) throw new HttpError(401, 'Sign in required');
  return user.id;
}

// ---------------------------------------------------------------- helpers

function keyFromPath(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname.replace(/^\/+/, ''));
  } catch {
    throw new HttpError(400, 'Bad path');
  }
  return decoded === '' ? '' : validKey(decoded);
}

function validKey(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 512) throw new HttpError(400, 'Bad path');
  if (/[\u0000-\u001f\\]/.test(value)) throw new HttpError(400, 'Bad path');
  for (const part of value.split('/')) {
    if (part === '' || part === '.' || part === '..') throw new HttpError(400, 'Bad path');
  }
  return value;
}

function encodeKey(key) {
  return key.split('/').map(encodeURIComponent).join('/');
}

function extension(key) {
  const m = /\.([A-Za-z0-9]+)$/.exec(key);
  return m ? m[1].toLowerCase() : '';
}

async function readJson(request) {
  try {
    const value = await request.json();
    if (value && typeof value === 'object') return value;
  } catch {
    /* fall through */
  }
  throw new HttpError(400, 'Expected a JSON body');
}

function originAllowed(origin, env) {
  if (!origin) return false;
  return String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .some((entry) => {
      if (!entry.includes('*')) return entry === origin;
      const pattern = entry.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+');
      return new RegExp(`^${pattern}$`, 'i').test(origin);
    });
}

function writeCors(request, env) {
  const origin = request.headers.get('Origin');
  if (!originAllowed(origin, env)) return {};
  return { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' };
}

function preflight(request, env) {
  const cors = writeCors(request, env);
  if (!cors['Access-Control-Allow-Origin']) return new Response(null, { status: 403 });
  return new Response(null, {
    status: 204,
    headers: {
      ...cors,
      'Access-Control-Allow-Methods': 'GET, HEAD, PUT, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '86400',
    },
  });
}

function json(data, status, request, env) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...writeCors(request, env) },
  });
}
