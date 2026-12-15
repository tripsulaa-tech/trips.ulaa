import { supabase } from './supabase';
import { IMAGE_CDN_URL, publicUrlForPath } from '../utils/storageUrls';

// Talks to the Cloudflare Worker in cloudflare/image-worker. Reads are plain public
// URLs; writes carry the signed-in admin's Supabase access token, and the Worker asks
// the database (public.is_admin()) whether to allow them.

async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Sign in again to upload images.');
  return { Authorization: `Bearer ${token}` };
}

async function failure(res: Response, fallback: string): Promise<Error> {
  let detail = '';
  try {
    detail = ((await res.json()) as { error?: string }).error ?? '';
  } catch {
    /* not JSON */
  }
  return new Error(detail ? `${fallback}: ${detail}` : `${fallback} (${res.status})`);
}

/** Stores an image at a bucket-relative path (overwrites if it exists). */
export async function putObject(path: string, body: Blob, contentType?: string): Promise<void> {
  const res = await fetch(publicUrlForPath(path), {
    method: 'PUT',
    headers: { ...(await authHeader()), 'Content-Type': contentType || body.type || 'application/octet-stream' },
    body,
  });
  if (!res.ok) throw await failure(res, 'Image upload failed');
}

/** Deletes images by bucket-relative path. Missing files are ignored. */
export async function removeObjects(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const res = await fetch(`${IMAGE_CDN_URL}/_api/delete`, {
    method: 'POST',
    headers: { ...(await authHeader()), 'Content-Type': 'application/json' },
    body: JSON.stringify({ paths }),
  });
  if (!res.ok) throw await failure(res, 'Image delete failed');
}

/** Renames an image (bucket-relative paths). Throws if the source does not exist. */
export async function moveObject(from: string, to: string): Promise<void> {
  const res = await fetch(`${IMAGE_CDN_URL}/_api/move`, {
    method: 'POST',
    headers: { ...(await authHeader()), 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to }),
  });
  if (!res.ok) throw await failure(res, 'Image move failed');
}
