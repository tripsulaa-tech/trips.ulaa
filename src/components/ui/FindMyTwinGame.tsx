import { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Users, MagnifyingGlass, ChatCircleDots, Heart, DeviceMobile, Play, SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react';
import Modal from './Modal';
import { useSynth } from './gameAudio';
import { GameTile } from './gameParts';
import { primaryBtn, ghostBtn, glass } from './gameUi';
import FindMyTwinOnline from './FindMyTwinOnline';
import { loadTwinSession } from './findMyTwinApi';
import { useAskFirst } from './useAskFirst';
import { QUESTIONS } from './findMyTwinEngine';
import { useTwinPromptsSync } from './useGameContentSync';

// "Find My Twin": a get-to-know-each-other game for a group in the same place.
// Everyone answers quick this-or-that questions on their own phone. The
// database secretly scores every pair, then each phone says "You + Ulaa, 92%
// match. Find Ulaa!". When two twins find each other a conversation prompt
// unlocks; when every pair has talked, the next round unlocks. Each round
// pairs people with someone new, so the game builds connections step by step.
// Needs the Supabase tables in supabase/migration/add_find_my_twin.sql.

const MUTE_KEY = 'ulaa:packbag:muted'; // one sound setting for all the games

interface FindMyTwinGameProps {
  tripId?: string;
  tripSlug?: string;
  tripTitle?: string;
  className?: string;
  compact?: boolean;
  thumb?: boolean;
  /** Slim one-line tile (admin Games page). */
  row?: boolean;
}

export default function FindMyTwinGame({ tripTitle = 'Ulaa', className = '', compact = false, thumb = false, row = false }: FindMyTwinGameProps) {
  const reduce = useReducedMotion();
  useTwinPromptsSync();
  const [open, setOpen] = useState(false);
  const [online, setOnline] = useState(false);
  const [savedRoom, setSavedRoom] = useState<string | null>(null);
  const [muted, setMuted] = useState<boolean>(() => {
    try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
  });
  const mutedRef = useRef(muted);
  const { ensure, onPressCapture } = useSynth(mutedRef);

  const toggleMute = () => {
    const next = !muted;
    mutedRef.current = next;
    setMuted(next);
    try { localStorage.setItem(MUTE_KEY, next ? '1' : '0'); } catch { /* not remembered */ }
  };

  const close = () => { setOpen(false); setOnline(false); };

  // X / Escape: ask first when the player is inside a room. Uses the app's themed dialog.
  const askFirst = useAskFirst();
  const requestClose = () => {
    const roomCode = online ? loadTwinSession()?.code : undefined;
    void askFirst(roomCode ? {
      title: 'Close the game?',
      message: `You are still in room ${roomCode}. You can rejoin it from the Find My Twin tile.`,
      confirmLabel: 'Close',
      cancelLabel: 'Keep playing',
      variant: 'default',
    } : null, close);
  };

  return (
    <div className={className}>
      <GameTile
        onClick={() => { setSavedRoom(loadTwinSession()?.code ?? null); setOnline(false); setOpen(true); }}
        compact={compact}
        thumb={thumb}
        row={row}
        Icon={Users}
        accent="gold"
        title="Find My Twin"
        subtitle="Who is your travel match?"
        chip="New · Group game"
      />

      <Modal isOpen={open} onClose={requestClose} ariaLabel="Find My Twin group game" size="sm" flush fullScreen>
        <div onPointerDownCapture={onPressCapture} className="[-webkit-tap-highlight-color:transparent] touch-manipulation relative overflow-hidden bg-gradient-to-b from-dark via-footer to-neutral-900 text-cream px-4 pt-[max(4rem,calc(env(safe-area-inset-top)+3.5rem))] pb-[max(1.5rem,env(safe-area-inset-bottom))] min-h-[100dvh] flex justify-center items-center md:py-10">
          <div className="relative w-full max-w-md md:max-w-2xl lg:max-w-3xl flex flex-col">
            <span className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-72 rounded-full bg-primary/35 blur-3xl pointer-events-none" aria-hidden="true" />
            <span className="absolute -top-10 -right-16 w-56 h-56 rounded-full bg-gold/20 blur-3xl pointer-events-none" aria-hidden="true" />

            {!online ? (
              <div className="relative text-center pt-3 md:pt-0 md:grid md:grid-cols-[1fr_1.15fr] md:gap-12 lg:gap-16 md:items-center">
                <div>
                <motion.div
                  className="w-20 h-20 md:w-28 md:h-28 mx-auto mb-4 rounded-[28px] bg-gradient-to-br from-gold-300 to-gold text-dark flex items-center justify-center shadow-[0_14px_36px_rgba(200,150,42,0.45)]"
                  animate={reduce ? undefined : { y: [0, -6, 0], rotate: [-3, 3, -3] }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                  aria-hidden="true"
                >
                  <Users size={46} weight="duotone" />
                </motion.div>
                <span className="inline-block text-xs font-bold uppercase tracking-[0.2em] text-gold-300 bg-gold/15 border border-gold/30 rounded-full px-3 py-1 mb-2">Group game · 2 to 24 players</span>
                <h2 className="font-display text-4xl md:text-5xl font-extrabold text-white leading-tight">Find My Twin</h2>
                <p className="text-sm text-cream/60 mt-1 mb-4 px-4">Answer {QUESTIONS.length} quick travel questions. ULAA secretly matches you with a travel twin. Then you have to find them!</p>
                </div>
                <div className="min-w-0">

                <ul className={`${glass} text-left divide-y divide-white/10 mb-4`}>
                  {[
                    { I: Heart, c: 'bg-primary/25 text-peach', t: <>Pick <strong className="text-white">{QUESTIONS[0].left.label} or {QUESTIONS[0].right.label}, {QUESTIONS[1].left.label} or {QUESTIONS[1].right.label}</strong> and {QUESTIONS.length - 2} more.</> },
                    { I: MagnifyingGlass, c: 'bg-gold/20 text-gold-300', t: <>ULAA says <strong className="text-white">"You + Ulaa, 92% match. Find Ulaa!"</strong></> },
                    { I: ChatCircleDots, c: 'bg-secondary/25 text-peach', t: <>Meet, answer a question together, and <strong className="text-white">unlock the next round</strong>.</> },
                  ].map((r, i) => (
                    <li key={i} className="flex items-center gap-3 px-3 py-2.5 text-[13px] text-cream/75">
                      <span className={`w-7 h-7 shrink-0 rounded-lg flex items-center justify-center ${r.c}`}><r.I size={16} weight="duotone" /></span>
                      <span>{r.t}</span>
                    </li>
                  ))}
                </ul>

                <div className="space-y-2.5">
                  {savedRoom && (
                    <button type="button" onClick={() => { ensure(); setOnline(true); }} className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] ${primaryBtn}`}><Play size={18} weight="fill" /> Rejoin room {savedRoom}</button>
                  )}
                  <button type="button" onClick={() => { ensure(); setOnline(true); }} className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] ${savedRoom ? ghostBtn : primaryBtn}`}>
                    <DeviceMobile size={18} weight="duotone" /> Host or join a room
                  </button>
                </div>
                <p className="mt-3 text-xs text-cream/55 px-4">Best played together in the same place, each on their own phone.</p>
                <button type="button" onClick={toggleMute} className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-cream/50 hover:text-cream transition-colors">
                  {muted ? <SpeakerSlash size={14} /> : <SpeakerHigh size={14} />} Sound {muted ? 'off' : 'on'}
                </button>
                </div>
              </div>
            ) : (
              <FindMyTwinOnline tripTitle={tripTitle} onExit={() => { setSavedRoom(loadTwinSession()?.code ?? null); setOnline(false); }} />
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
