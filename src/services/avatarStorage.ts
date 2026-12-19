import { getCustomerSupabase } from './customerSupabase';
import { IMAGE_CDN_URL, publicUrlForPath } from '../utils/storageUrls';

// Profile photos: shrunk in the browser to a 256 px square (about 10-25 KB) and stored on the
// Cloudflare image Worker under avatars/<user id>/. The Worker checks the customer's sign-in and
// only lets them write inside their own folder (see cloudflare/image-worker/src/index.js).

const SIZE = 256;
const AVATAR_PATH = 'avatars/';

async function token(): Promise<string> {
  const { data } = await getCustomerSupabase().auth.getSession();
  const t = data.session?.access_token;
  if (!t) throw new Error('Sign in again to change your photo.');
  return t;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Centre-crops to a square and shrinks to 256 px as WebP (JPEG where the browser cannot write WebP). */
export async function shrinkAvatar(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image.');
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error('That image could not be read. Try a JPEG or PNG.');
  });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not process the image.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bitmap.close();
  let blob = await toBlob(canvas, 'image/webp', 0.8);
  if (!blob || blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', 0.8);
  if (!blob) throw new Error('Could not process the image.');
  return blob;
}

/** Uploads a new profile photo and returns its public URL. */
export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const blob = await shrinkAvatar(file);
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${AVATAR_PATH}${userId}/${Date.now()}.${ext}`;
  const res = await fetch(publicUrlForPath(path), {
    method: 'PUT',
    headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': blob.type },
    body: blob,
  });
  if (!res.ok) throw new Error(res.status === 413 ? 'That photo is too large.' : "Couldn't upload your photo. Please try again.");
  return publicUrlForPath(path);
}

/** Best-effort removal of an old photo (never throws: a leftover file is harmless). */
export async function deleteAvatarFile(url: string | null | undefined): Promise<void> {
  if (!url || !url.startsWith(`${IMAGE_CDN_URL}/${AVATAR_PATH}`)) return;
  try {
    await fetch(`${IMAGE_CDN_URL}/_api/avatar-delete`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: decodeURIComponent(url.slice(IMAGE_CDN_URL.length + 1)) }),
    });
  } catch { /* ignore */ }
}

/** Only our own avatar URLs are ever shown. */
export const isAvatarUrl = (v: unknown): v is string => typeof v === 'string' && v.startsWith(`${IMAGE_CDN_URL}/${AVATAR_PATH}`);
