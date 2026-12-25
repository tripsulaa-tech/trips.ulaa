import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowsClockwise, DownloadSimple, X } from '@phosphor-icons/react';
import { actionClass } from './actionStyles';

type Side = 'front' | 'back';

const safeName = (name: string) => name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'Traveler';

function saveUrl(url: string, fileName: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * The traveller's Travel Card, both sides. It opens as a bottom sheet on phones and a dialog on
 * larger screens: tap the card (or swipe it, or use the Front / Back switch) to flip it, then
 * download either side as a PNG.
 */
export default function TravelCardView({ name, open, onClose }: { name: string; open: boolean; onClose: () => void }) {
  return createPortal(<AnimatePresence>{open && <CardSheet name={name} onClose={onClose} />}</AnimatePresence>, document.body);
}

// Mounted only while open, so every opening starts fresh (front side showing, card drawn anew).
function CardSheet({ name, onClose }: { name: string; onClose: () => void }) {
  const reduceMotion = useReducedMotion();
  const [side, setSide] = useState<Side>('front');
  const [urls, setUrls] = useState<Record<Side, string> | null>(null);
  const [failed, setFailed] = useState(false);

  // Draw both sides once, when the sheet first opens.
  useEffect(() => {
    let cancelled = false;
    const made: string[] = [];
    (async () => {
      try {
        const [card, layout] = await Promise.all([import('../../utils/travelCard'), import('../../utils/travelCardLayout')]);
        const [front, back] = await Promise.all([
          card.renderTravelCardBlob(name, 'traveler'),
          card.renderTravelCardBackBlob(layout.DEFAULT_BACK_CARD_TEXT),
        ]);
        const next = { front: URL.createObjectURL(front), back: URL.createObjectURL(back) };
        made.push(next.front, next.back);
        if (cancelled) made.forEach((u) => URL.revokeObjectURL(u));
        else setUrls(next);
      } catch (err) {
        console.error('Failed to create Travel Card', err);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      made.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [name]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const flip = () => setSide((s) => (s === 'front' ? 'back' : 'front'));
  const download = (which: Side) => {
    if (!urls) return;
    saveUrl(urls[which], which === 'front' ? `ULAA-Travel-Card-${safeName(name)}.png` : 'ULAA-Travel-Card-Back.png');
  };
  const faceStyle = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' } as const;

  return (
    <div className="fixed inset-0 z-(--z-sheet) flex flex-col justify-end sm:items-center sm:justify-center" role="dialog" aria-modal="true" aria-label="Your Travel Card">
      <motion.div className="absolute inset-0 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div
        className="relative flex max-h-[92%] w-full flex-col rounded-t-2xl bg-white shadow-warm-lg sm:max-w-sm sm:rounded-2xl"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'tween', duration: 0.22 }}
      >
        <div className="flex items-center gap-2 border-b border-background-warm px-4 pb-3 pt-4">
          <h2 className="min-w-0 flex-1 truncate font-button text-base font-bold text-dark">Your Travel Card</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-1.5 rounded-full p-1.5 text-dark-muted hover:bg-background-warm outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto px-4 pb-4 pt-4">
          {/* Front / Back switch */}
          <div className="mx-auto mb-4 grid w-48 grid-cols-2 rounded-lg bg-background-warm p-1" role="group" aria-label="Card side">
            {(['front', 'back'] as Side[]).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={side === s}
                onClick={() => setSide(s)}
                className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 h-9 rounded-md text-sm font-button font-semibold capitalize transition-colors ${side === s ? 'bg-primary text-white shadow-card' : 'text-dark'}`}
              >
                {s}
              </button>
            ))}
          </div>

          {/* The card: tap or swipe to flip */}
          <div className="mx-auto w-44 sm:w-52" style={{ perspective: 1200 }}>
            <motion.div
              className="relative aspect-[1276/2031] w-full cursor-pointer"
              style={{ transformStyle: 'preserve-3d', touchAction: 'pan-y' }}
              animate={{ rotateY: side === 'back' ? 180 : 0 }}
              transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 140, damping: 18 }}
              onTap={flip}
              onPanEnd={(_, info) => { if (Math.abs(info.offset.x) > 50 && Math.abs(info.offset.x) > Math.abs(info.offset.y)) flip(); }}
              role="button"
              tabIndex={0}
              aria-label={`Showing the ${side} of the card. Tap to flip.`}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } }}
            >
              {([['front', 0], ['back', 180]] as const).map(([which, rot]) => (
                <div key={which} className="absolute inset-0 overflow-hidden rounded-2xl shadow-warm-lg" style={{ ...faceStyle, transform: `rotateY(${rot}deg)` }}>
                  {urls ? (
                    <img src={urls[which]} alt={`Travel Card, ${which}`} className="h-full w-full select-none object-cover" draggable={false} />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-background-warm text-xs text-dark-muted" role="status">
                      {failed ? "Couldn't load" : 'Drawing…'}
                    </div>
                  )}
                </div>
              ))}
            </motion.div>
          </div>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-dark-muted">
            <ArrowsClockwise size={14} aria-hidden="true" /> Tap or swipe the card to flip it
          </p>
          {failed && <p className="mt-2 text-center text-body text-danger-fg" role="alert">Couldn't create your Travel Card. Please try again.</p>}
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-background-warm px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <button type="button" disabled={!urls} onClick={() => download('front')} className={actionClass('primary')}>
            <DownloadSimple size={18} aria-hidden="true" /> Save front
          </button>
          <button type="button" disabled={!urls} onClick={() => download('back')} className={actionClass('primary')}>
            <DownloadSimple size={18} aria-hidden="true" /> Save back
          </button>
        </div>
      </motion.div>
    </div>
  );
}
