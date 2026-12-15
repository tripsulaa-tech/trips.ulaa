import { STORAGE_BUCKET } from '../constants/storage';

/** Public base URL of the image service (Cloudflare Worker + R2), without a trailing slash.
 *  Set VITE_IMAGE_CDN_URL to change it; the default is the production image domain. */
export const IMAGE_CDN_URL = (
  (import.meta.env.VITE_IMAGE_CDN_URL as string | undefined) || 'https://ulaa-images.ulaatrips-img.workers.dev'
).replace(/\/+$/, '');

// Photos uploaded before the move to Cloudflare R2 are stored in the database as
//   https://<project>.supabase.co/storage/v1/object/public/ulaa/<path>
// Both shapes are understood here so nothing breaks while URLs are being migrated
// (supabase/migration/migrate_image_urls_to_r2.sql rewrites the old ones).
const LEGACY_MARKER = '/storage/v1/object/public/';

export interface ParsedStorageUrl {
  /** Everything before the bucket-relative path; prefix + path rebuilds a URL on the same host. */
  prefix: string;
  /** Bucket-relative path exactly as it appears in the URL (still percent-encoded, no query/hash). */
  encodedPath: string;
}

/** Splits one of our image URLs into host prefix + path. Returns null for any other URL. */
export function parseStorageUrl(src: string | undefined | null): ParsedStorageUrl | null {
  if (!src) return null;
  let prefix: string;
  let rest: string;

  const cdn = `${IMAGE_CDN_URL}/`;
  if (src.startsWith(cdn)) {
    prefix = cdn;
    rest = src.slice(cdn.length);
  } else {
    const idx = src.indexOf(LEGACY_MARKER);
    if (idx === -1) return null;
    const afterMarker = src.slice(idx + LEGACY_MARKER.length);
    const bucketPrefix = `${STORAGE_BUCKET}/`;
    if (!afterMarker.startsWith(bucketPrefix)) return null;
    prefix = src.slice(0, idx + LEGACY_MARKER.length) + bucketPrefix;
    rest = afterMarker.slice(bucketPrefix.length);
  }

  const cut = rest.search(/[?#]/);
  const encodedPath = cut === -1 ? rest : rest.slice(0, cut);
  return encodedPath ? { prefix, encodedPath } : null;
}

/** True when the URL points at our own image storage (new or legacy). */
export function isManagedUrl(src: string | undefined | null): boolean {
  return parseStorageUrl(src) !== null;
}

/** Decoded bucket-relative path of one of our image URLs, e.g. "albums/abc/1699-photo.webp". */
export function pathFromUrl(src: string | undefined | null): string | null {
  const parsed = parseStorageUrl(src);
  if (!parsed) return null;
  try {
    return decodeURIComponent(parsed.encodedPath);
  } catch {
    return null;
  }
}

/** Public URL for a bucket-relative path. */
export function publicUrlForPath(path: string): string {
  return `${IMAGE_CDN_URL}/${path.split('/').map(encodeURIComponent).join('/')}`;
}
