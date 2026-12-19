import { useSyncExternalStore } from 'react';
import type { User } from '@supabase/supabase-js';
import { fetchMyProfile } from '../services/api/myProfile';
import { isAvatarUrl } from '../services/avatarStorage';

/**
 * The signed-in customer's profile photo, shared by the bottom bar and the account page.
 * Remembered in localStorage per user, so the bar shows the photo instantly on the next visit
 * instead of flashing initials while the profile loads.
 */
const urls: Record<string, string | null> = {};
const requested = new Set<string>();
const subs = new Set<() => void>();
const KEY = (uid: string) => `ulaa-avatar:${uid}`;

function read(uid: string): string | null {
  try { const v = localStorage.getItem(KEY(uid)); return isAvatarUrl(v) ? v : null; } catch { return null; }
}

export function setAvatar(uid: string, url: string | null): void {
  urls[uid] = url;
  try { if (url) localStorage.setItem(KEY(uid), url); else localStorage.removeItem(KEY(uid)); } catch { /* ignore */ }
  subs.forEach((f) => f());
}

export function useAvatarUrl(uid: string | undefined): string | null {
  return useSyncExternalStore(
    (cb) => { subs.add(cb); return () => { subs.delete(cb); }; },
    () => {
      if (!uid) return null;
      if (!(uid in urls)) urls[uid] = read(uid);
      return urls[uid];
    },
  );
}

/** Looks the photo up once per user per page load (the profile is one small database call). */
export function loadAvatar(uid: string): void {
  if (requested.has(uid)) return;
  requested.add(uid);
  fetchMyProfile()
    .then((p) => setAvatar(uid, isAvatarUrl(p.data.avatar_url) ? p.data.avatar_url : null))
    .catch(() => { requested.delete(uid); /* keep the remembered photo; retry next time */ });
}

/** The Google profile photo of a user who signed in with Google (used until they upload their own). Only Google's
 *  own image host is accepted, and it is asked for at 128 px so it stays small. */
export function googlePhoto(user: User | null | undefined): string | null {
  const m = (user?.user_metadata ?? {}) as { avatar_url?: string; picture?: string };
  const raw = m.avatar_url || m.picture;
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || !/(^|\.)googleusercontent\.com$/.test(u.hostname)) return null;
    return raw.replace(/=s\d+(-c)?$/, '') + '=s128-c';
  } catch { return null; }
}
