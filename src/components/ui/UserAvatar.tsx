import { useRef, useState } from 'react';
import { Camera } from '@phosphor-icons/react';
import { googlePhoto, useAvatarUrl, setAvatar } from '../../hooks/useAvatar';
import { useCustomerAuth } from '../../context/useCustomerAuth';
import { deleteAvatarFile, uploadAvatar } from '../../services/avatarStorage';
import { useToast } from './useToast';

const initialsOf = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?';

/** Round profile picture: the customer's photo, or their initials when they have none. */
export function UserAvatar({ uid, name, className = 'h-12 w-12 text-base' }: { uid: string | undefined; name: string; className?: string }) {
  const { user } = useCustomerAuth();
  const url = useAvatarUrl(uid) ?? googlePhoto(user);
  // A photo that fails to load falls back to the initials.
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <span className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary font-display font-bold text-white ${className}`} aria-hidden="true">
      {url && url !== broken ? <img src={url} alt="" width={256} height={256} referrerPolicy="no-referrer" onError={() => setBroken(url)} className="h-full w-full object-cover" draggable={false} /> : initialsOf(name)}
    </span>
  );
}

/** The avatar with a small camera button: tap to pick a photo. Saves it to the profile and updates the bottom bar. */
export function AvatarEditor({
  uid, name, save, className,
}: {
  uid: string;
  name: string;
  /** Writes avatar_url into the saved profile; resolves false if saving failed. */
  save: (url: string | null) => Promise<boolean>;
  className?: string;
}) {
  const url = useAvatarUrl(uid);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function onPick(file: File | undefined) {
    if (!file || busy) return;
    setBusy(true);
    try {
      const next = await uploadAvatar(uid, file);
      if (!(await save(next))) { void deleteAvatarFile(next); throw new Error("Couldn't save your photo. Please try again."); }
      const old = url;
      setAvatar(uid, next);
      void deleteAvatarFile(old);
      toast.success('Profile photo updated');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't update your photo.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  async function onRemove() {
    if (!url || busy) return;
    setBusy(true);
    try {
      if (!(await save(null))) throw new Error("Couldn't remove your photo. Please try again.");
      setAvatar(uid, null);
      void deleteAvatarFile(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't remove your photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative shrink-0">
      <UserAvatar uid={uid} name={name} className={className ?? 'h-12 w-12 text-base'} />
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(e) => { void onPick(e.target.files?.[0]); }} />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label={url ? 'Change profile photo' : 'Add profile photo'}
        className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] min-w-[44px] absolute -bottom-3 -right-3 flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-60"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-primary shadow-card">
          {busy ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-primary border-t-transparent" /> : <Camera size={13} weight="fill" aria-hidden="true" />}
        </span>
      </button>
      {url && !busy && (
        <button type="button" onClick={() => { void onRemove(); }} aria-label="Remove profile photo" className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] min-w-[44px] absolute -right-3 -top-3 flex h-11 w-11 items-center justify-center rounded-full"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs font-bold leading-none text-dark shadow-card">×</span></button>
      )}
    </div>
  );
}
