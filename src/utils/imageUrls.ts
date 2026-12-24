import type { SyntheticEvent } from 'react';
import { parseStorageUrl, pathFromUrl, toCdnUrl } from './storageUrls';
import siteImageManifest from '../generated/siteImageManifest.json';

// Thumbnail URLs
// --------------
// Grids, filmstrips and cards show photos at a few hundred pixels, but the
// stored originals are 0.3-2 MB. Convention (no database change needed):
//   <bucket>/albums/x/123-photo.jpg  ->  <bucket>/thumbs/albums/x/123-photo.webp
// Thumbnails are created on upload (uploadImage in services/api/shared.ts) and,
// for existing photos, by scripts/make-thumbs.mjs. If a thumbnail is missing the
// <img> falls back to the original, so a page never breaks - it just costs the
// old bandwidth.

const THUMB_FOLDER = 'thumbs';

/** Bucket-relative thumbnail path, e.g. albums/x/1-a.jpg -> thumbs/albums/x/1-a.webp */
export function thumbPath(path: string): string {
  return `${THUMB_FOLDER}/${path.replace(/\.[A-Za-z0-9]+$/, '')}.webp`;
}

// Stock photos pasted as links aren't in our storage, so they have no thumbnail.
// These sites can resize on request, so ask them for the same 720px width.
function resizedStockUrl(src: string): string {
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return src; // relative path: nothing to resize
  }
  if (url.hostname === 'images.pexels.com') {
    url.searchParams.set('auto', 'compress');
    url.searchParams.set('cs', 'tinysrgb');
  } else if (url.hostname === 'images.unsplash.com' || url.hostname === 'plus.unsplash.com') {
    url.searchParams.set('auto', 'format');
    url.searchParams.set('q', '75');
  } else {
    return src;
  }
  url.searchParams.set('w', '720');
  url.searchParams.delete('h');
  url.searchParams.delete('dpr');
  return url.toString();
}

/** Thumbnail URL for one of our storage URLs or a Pexels/Unsplash link; anything else is returned unchanged. */
export function thumbUrl(rawSrc: string): string {
  const src = toCdnUrl(rawSrc); // old Supabase links are served from Cloudflare R2 now
  const parsed = parseStorageUrl(src);
  if (!parsed) return resizedStockUrl(src);
  const path = parsed.encodedPath;
  if (path.startsWith(`${THUMB_FOLDER}/`)) return src;
  if (/\.(gif|svg)$/i.test(path)) return src; // animated / vector: no thumbnail
  return `${parsed.prefix}${thumbPath(path)}`;
}

/**
 * Spread onto an <img> / <motion.img> instead of passing src:
 *   <img {...thumbImgProps(url)} alt="" />
 * Loads the thumbnail and, if it is missing, switches once to the original.
 */
export function thumbImgProps(rawSrc: string): {
  src: string;
  onError?: (e: SyntheticEvent<HTMLImageElement>) => void;
} {
  const src = toCdnUrl(rawSrc);
  const thumb = thumbUrl(src);
  if (thumb === src) return { src };
  return {
    src: thumb,
    onError: (e) => {
      const img = e.currentTarget;
      if (img.dataset.thumbFallback === '1') return;
      img.dataset.thumbFallback = '1';
      img.src = src;
    },
  };
}

// Site images served from the website itself
// ------------------------------------------
// Logos, hero banners, the founder photo and About-page photos are the same for
// every visitor, so they are mirrored into public/site-images/ (see
// scripts/mirror-site-images.mjs) and served by the website's own host instead of
// Supabase Storage. That keeps them out of Supabase's cached-egress quota, and
// means a traffic spike on these images can never take login and data down.
//
// The database keeps the original Supabase URLs (admin editing is unchanged);
// only the <img> src is swapped at render time, and only for files listed in the
// manifest. A photo the admin uploads later is not in the manifest yet, so it
// simply keeps loading from Supabase until the mirror script is run again.

const LOCAL_SITE_IMAGES = new Set<string>(siteImageManifest as string[]);

/** Local /site-images/... URL for a mirrored image; any other URL is returned unchanged. */
export function localSiteImage(rawSrc: string | undefined | null): string {
  const src = toCdnUrl(rawSrc);
  if (!src) return src ?? '';
  if (LOCAL_SITE_IMAGES.size === 0) return src;
  const path = pathFromUrl(src);
  if (!path || !LOCAL_SITE_IMAGES.has(path)) return src;
  return `/site-images/${path.split('/').map(encodeURIComponent).join('/')}`;
}

/**
 * For photos shown small (grid tiles, cards): a mirrored local copy if one
 * exists, otherwise the ~720px thumbnail with automatic fallback to the
 * original. Do NOT use for full-width hero banners.
 */
export function siteThumbImgProps(src: string | undefined | null): {
  src: string;
  onError?: (e: SyntheticEvent<HTMLImageElement>) => void;
} {
  const local = localSiteImage(src);
  if (local !== toCdnUrl(src ?? '')) return { src: local }; // mirrored copy
  return thumbImgProps(local);
}
