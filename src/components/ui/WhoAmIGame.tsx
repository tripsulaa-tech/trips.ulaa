import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Play, ArrowCounterClockwise, ShareNetwork, Star, Question, SpeakerHigh, SpeakerSlash, Trophy,
  Pause, X, Check, ArrowLeft, ArrowRight, Smiley, Hand, Timer,
} from '@phosphor-icons/react';
import Modal from './Modal';
import { useAskFirst } from './useAskFirst';
import { SITE_HOST, SITE_ORIGIN } from '../../constants/site';
import { getWhatsAppLink } from '../../utils/utils-index';
import { buildScoreCard } from './packBagScoreCard';
import { useSynth } from './gameAudio';
import { ScoreRing, Confetti, GameTile, NameField } from './gameParts';
import { GOLD_GRAD_TEXT, primaryBtn, ghostBtn, iconBtn, glass, eyebrow, shareCardImage, cleanName, loadPlayerName, savePlayerName } from './gameUi';
import { useGameContent } from '../../hooks/useGameContent';
import {
  WHO_AM_I_DEFAULTS, WHO_AM_I_DECK_IDS, WHO_AM_I_DECK_LABEL, sanitizeWhoAmIContent, wordsForDeck,
  type WhoAmIDeckChoice,
} from './whoAmIWords';

// "Who am I?" (forehead mode). One player holds the phone to their forehead with
// the word facing their friends, who give clues without saying it. A friend taps
// the RIGHT half of the screen for Correct and the LEFT half for Pass. The word
// fills the screen in landscape; if the phone is held upright the play area is
// turned sideways so the word still reads landscape (see Stage).
// Front-end only: best scores and the sound setting live in localStorage, the
// sounds are synthesised (gameAudio.ts), the share button makes a score-card image.

const MUTE_KEY = 'ulaa:packbag:muted'; // shared with the other games: one sound setting
const DURATIONS = [60, 90, 120] as const;
const DECK_CHOICES: WhoAmIDeckChoice[] = ['mixed', ...WHO_AM_I_DECK_IDS];
const PER_MINUTE_RING_MAX = 15; // correct answers per minute that fill the score ring
const MARK_COOLDOWN_MS = 220;   // ignores a double tap so one word is never marked twice

interface Mark { word: string; ok: boolean }

const bestKeyFor = (deck: WhoAmIDeckChoice, seconds: number) => `ulaa:whoami:best:${deck}:${seconds}`;

function readBest(key: string): number {
  try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; }
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Splits a long name over two balanced lines so it can be shown bigger. */
function splitLines(word: string): string[] {
  const parts = word.split(' ');
  if (parts.length < 2 || word.length <= 12) return [word];
  let best = [word];
  let bestMax = word.length;
  for (let i = 1; i < parts.length; i++) {
    const a = parts.slice(0, i).join(' ');
    const b = parts.slice(i).join(' ');
    const m = Math.max(a.length, b.length);
    if (m < bestMax) { bestMax = m; best = [a, b]; }
  }
  return best;
}

function rating(correct: number, seconds: number): { title: string; blurb: string; stars: number } {
  const perMinute = (correct * 60) / seconds;
  if (perMinute >= 12) return { title: 'Mind reader', blurb: 'Your friends could barely finish the clues!', stars: 3 };
  if (perMinute >= 7) return { title: 'Sharp guesser', blurb: 'Quick on the uptake. One more round?', stars: 2 };
  if (perMinute >= 3) return { title: 'Getting warmer', blurb: 'Better clues, faster guesses. Go again!', stars: 1 };
  return { title: 'Warming up', blurb: 'Tough round. The next one will be better!', stars: 0 };
}

type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };
function lockLandscape() {
  // Only works for installed apps / full screen, so a refusal is expected and fine.
  try { void (screen.orientation as LockableOrientation | undefined)?.lock?.('landscape')?.catch(() => { /* not allowed here */ }); } catch { /* unsupported */ }
}
function unlockOrientation() {
  try { screen.orientation?.unlock?.(); } catch { /* unsupported */ }
}

function usePortrait(): boolean {
  const [portrait, setPortrait] = useState(() => (typeof window !== 'undefined' ? window.matchMedia('(orientation: portrait)').matches : false));
  useEffect(() => {
    const mq = window.matchMedia('(orientation: portrait)');
    const on = () => setPortrait(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return portrait;
}

/** The word, as big as the free space allows (re-measured on every resize or rotation). */
function BigWord({ word, reduce }: { word: string; reduce: boolean }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const lines = useMemo(() => splitLines(word), [word]);
  const longest = Math.max(...lines.map(l => l.length), 1);
  const px = size.w && size.h
    ? Math.max(28, Math.floor(Math.min((size.h * 0.8) / (lines.length * 1.12), (size.w * 0.92) / (longest * 0.58), 260)))
    : 48;

  return (
    <div ref={boxRef} className="absolute inset-0 flex items-center justify-center px-4 pointer-events-none">
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={word}
          initial={reduce ? false : { opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.04 }}
          transition={{ duration: reduce ? 0 : 0.14 }}
          className="font-display font-extrabold text-white text-center leading-[1.1] [text-shadow:0_4px_24px_rgba(0,0,0,0.45)]"
          style={{ fontSize: px }}
        >
          {lines.map((l, i) => <span key={i} className="block">{l}</span>)}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

interface WhoAmIGameProps {
  tripId?: string;
  tripSlug: string;
  tripTitle: string;
  className?: string;
  compact?: boolean;
  thumb?: boolean;
  /** One slim full-width row (used in Admin -> Games). */
  row?: boolean;
  /** Open on the start screen straight away (the shared play link). */
  defaultOpen?: boolean;
}

type Phase = 'idle' | 'ready' | 'countdown' | 'playing' | 'done';

export default function WhoAmIGame({ tripSlug, tripTitle, className = '', compact = false, thumb = false, row = false, defaultOpen = false }: WhoAmIGameProps) {
  const reduce = !!useReducedMotion();
  const portrait = usePortrait();
  const content = useGameContent('who-am-i', WHO_AM_I_DEFAULTS, sanitizeWhoAmIContent);

  const [open, setOpen] = useState(defaultOpen);
  const [phase, setPhase] = useState<Phase>('idle');
  const [deck, setDeck] = useState<WhoAmIDeckChoice>('mixed');
  const [seconds, setSeconds] = useState<number>(60);
  const [paused, setPaused] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [current, setCurrent] = useState('');
  const [timeLeft, setTimeLeft] = useState(60);
  const [correct, setCorrect] = useState(0);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [flash, setFlash] = useState<{ id: number; ok: boolean } | null>(null);
  const [best, setBest] = useState(() => readBest(bestKeyFor('mixed', 60)));
  const [prevBest, setPrevBest] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);
  const [name, setName] = useState(loadPlayerName);
  const playerName = cleanName(name);
  const [muted, setMuted] = useState<boolean>(() => {
    try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
  });
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  const mutedRef = useRef(muted);
  const queueRef = useRef<string[]>([]);
  const idxRef = useRef(0);
  const marksRef = useRef<Mark[]>([]);
  const timeLeftRef = useRef(60);
  const lastMarkRef = useRef(0);
  const flashIdRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const cardBlobRef = useRef<Blob | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const { ensure, play, onPressCapture } = useSynth(mutedRef);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach(id => window.clearTimeout(id));
    timersRef.current = [];
  }, []);
  const later = (ms: number, fn: () => void) => { timersRef.current.push(window.setTimeout(fn, ms)); };

  // Best score is kept per deck and round length (a 120 s round is not comparable to a 60 s one).
  const chooseDeck = (d: WhoAmIDeckChoice) => { setDeck(d); setBest(readBest(bestKeyFor(d, seconds))); };
  const chooseSeconds = (s: number) => { setSeconds(s); setBest(readBest(bestKeyFor(deck, s))); };

  const nextWord = useCallback(() => {
    idxRef.current += 1;
    if (idxRef.current >= queueRef.current.length) {
      // Deck used up: reshuffle, avoiding the word we just showed being first again.
      const last = queueRef.current[queueRef.current.length - 1];
      let again = shuffle(queueRef.current);
      if (again.length > 1 && again[0] === last) again = [...again.slice(1), again[0]];
      queueRef.current = again;
      idxRef.current = 0;
    }
    setCurrent(queueRef.current[idxRef.current] ?? '');
  }, []);

  const endRun = useCallback(() => {
    clearTimers();
    unlockOrientation();
    const got = marksRef.current.filter(m => m.ok).length;
    const key = bestKeyFor(deck, seconds);
    const prev = readBest(key);
    if (got > prev) { try { localStorage.setItem(key, String(got)); } catch { /* not remembered */ } }
    setBest(Math.max(prev, got));
    setPrevBest(prev);
    setIsNewBest(prev > 0 && got > prev);
    setCorrect(got);
    setMarks([...marksRef.current]);
    setPaused(false);
    setPhase('done');
    play(got >= 5 ? 'win' : 'end');
  }, [clearTimers, deck, seconds, play]);

  // Round clock: runs only while actually playing (not paused, not in the background).
  useEffect(() => {
    if (phase !== 'playing' || paused) return;
    const id = window.setInterval(() => {
      timeLeftRef.current -= 1;
      setTimeLeft(timeLeftRef.current);
      if (timeLeftRef.current > 0 && timeLeftRef.current <= 5) play('tick');
      if (timeLeftRef.current <= 0) endRun();
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, paused, endRun, play]);

  // Pause automatically when the app or tab goes to the background.
  useEffect(() => {
    if (phase !== 'playing') return;
    const onHide = () => { if (document.hidden) setPaused(true); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [phase]);

  const mark = useCallback((ok: boolean) => {
    if (phase !== 'playing' || paused) return;
    const now = Date.now();
    if (now - lastMarkRef.current < MARK_COOLDOWN_MS) return;
    lastMarkRef.current = now;
    const word = queueRef.current[idxRef.current];
    if (!word) return;
    marksRef.current.push({ word, ok });
    if (ok) setCorrect(marksRef.current.filter(m => m.ok).length);
    flashIdRef.current += 1;
    setFlash({ id: flashIdRef.current, ok });
    play(ok ? 'good' : 'miss');
    nextWord();
  }, [phase, paused, nextWord, play]);

  // Keyboard: arrows mark (handy on a laptop), space pauses.
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); mark(true); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); mark(false); }
      else if (e.key === ' ') { e.preventDefault(); setPaused(p => !p); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, mark]);

  // Build the score card as soon as the round ends so sharing is instant.
  useEffect(() => {
    if (phase !== 'done') return;
    let cancelled = false;
    const rt = rating(correct, seconds);
    const passed = marks.filter(m => !m.ok).length;
    void buildScoreCard({
      score: correct, stars: rt.stars, title: rt.title, tripTitle, host: SITE_HOST, best, isNewBest,
      eyebrow: `WHO AM I?  ·  ${WHO_AM_I_DECK_LABEL[deck].toUpperCase()}`,
      unit: 'CORRECT',
      ringMax: Math.round((PER_MINUTE_RING_MAX * seconds) / 60),
      playerName,
      tiles: [
        { v: `${seconds}s`, l: 'ROUND' },
        { v: String(passed), l: 'PASSED' },
        { v: String(Math.max(best, correct)), l: 'PERSONAL BEST' },
      ],
    }).then(blob => {
      if (cancelled || !blob) return;
      cardBlobRef.current = blob;
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = URL.createObjectURL(blob);
      setPreviewUrl(previewUrlRef.current);
    }).catch(() => { /* share falls back to text */ });
    return () => { cancelled = true; };
  }, [phase, correct, marks, seconds, deck, best, isNewBest, tripTitle, playerName]);

  useEffect(() => () => {
    timersRef.current.forEach(id => window.clearTimeout(id));
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    unlockOrientation();
  }, []);

  const toggleMute = () => {
    const next = !muted;
    mutedRef.current = next;
    setMuted(next);
    try { localStorage.setItem(MUTE_KEY, next ? '1' : '0'); } catch { /* not remembered */ }
  };

  // Start / play again: deal a fresh shuffled deck and show the "hold it up" screen.
  const begin = () => {
    ensure();
    savePlayerName(name);
    clearTimers();
    const words = shuffle(wordsForDeck(content, deck));
    queueRef.current = words;
    idxRef.current = 0;
    marksRef.current = [];
    timeLeftRef.current = seconds;
    setCurrent(words[0] ?? '');
    setCorrect(0);
    setMarks([]);
    setFlash(null);
    setTimeLeft(seconds);
    setPaused(false);
    setIsNewBest(false);
    setPreviewUrl(null);
    cardBlobRef.current = null;
    setBest(readBest(bestKeyFor(deck, seconds)));
    lockLandscape();
    setPhase('ready');
  };

  const startCountdown = () => {
    ensure();
    clearTimers();
    setCountdown(3);
    setPhase('countdown');
    play('tick');
    later(1000, () => { setCountdown(2); play('tick'); });
    later(2000, () => { setCountdown(1); play('tick'); });
    later(3000, () => { setCountdown(0); play('go'); });
    later(3600, () => { lastMarkRef.current = Date.now(); setPhase('playing'); });
  };

  const close = () => { clearTimers(); unlockOrientation(); setOpen(false); setPhase('idle'); setPaused(false); };

  // X / Escape: ask first while a round is in progress (and hold the clock while asking).
  const askFirst = useAskFirst();
  const requestClose = () => {
    const inProgress = phase === 'ready' || phase === 'countdown' || phase === 'playing';
    void askFirst(inProgress ? {
      title: 'Quit this round?',
      message: 'Your current score will be lost.',
      confirmLabel: 'Quit round',
      cancelLabel: 'Keep playing',
    } : null, close, () => { if (phase === 'playing') setPaused(true); });
  };

  const backToMenu = () => { clearTimers(); setPhase('idle'); };

  const r = rating(correct, seconds);
  const passed = marks.filter(m => !m.ok).length;
  const deckLabel = WHO_AM_I_DECK_LABEL[deck];
  const themed = Boolean(tripSlug);
  const shareUrl = tripSlug ? `${SITE_ORIGIN}/trips/${tripSlug}` : `${SITE_ORIGIN}/games`;
  const shareText = playerName
    ? `${playerName} guessed ${correct} in ${seconds} seconds playing Ulaa's "Who am I?" (${deckLabel})! Think you can beat that? ${shareUrl}`
    : `I guessed ${correct} in ${seconds} seconds playing Ulaa's "Who am I?" (${deckLabel})! Think you can beat me? ${shareUrl}`;

  const share = async () => {
    if (sharing) return;
    setSharing(true);
    let blob: Blob | null = cardBlobRef.current;
    if (!blob) {
      try {
        blob = await buildScoreCard({
          score: correct, stars: r.stars, title: r.title, tripTitle, host: SITE_HOST, best, isNewBest,
          eyebrow: `WHO AM I?  ·  ${deckLabel.toUpperCase()}`, unit: 'CORRECT',
          ringMax: Math.round((PER_MINUTE_RING_MAX * seconds) / 60), playerName,
          tiles: [
            { v: `${seconds}s`, l: 'ROUND' },
            { v: String(passed), l: 'PASSED' },
            { v: String(Math.max(best, correct)), l: 'PERSONAL BEST' },
          ],
        });
      } catch { blob = null; }
    }
    setSharing(false);
    await shareCardImage(blob, {
      filename: 'ulaa-who-am-i.png',
      title: 'Who am I?',
      text: shareText,
      fallbackLink: getWhatsAppLink('', shareText),
    });
  };

  // The play area. In landscape it is simply the full screen. Held upright, it is a
  // landscape-sized box turned 90 degrees, so the word still reads sideways-on.
  const stageStyle: CSSProperties | undefined = portrait
    ? { position: 'fixed', top: 0, left: '100%', width: '100dvh', height: '100dvw', transformOrigin: 'top left', transform: 'rotate(90deg)' }
    : undefined;
  const inStage = phase === 'ready' || phase === 'countdown' || phase === 'playing';
  const low = timeLeft <= 10;

  const iconBtnSm = `${iconBtn} !w-9 !h-9`;

  return (
    <div className={className}>
      <GameTile
        onClick={() => setOpen(true)}
        compact={compact}
        thumb={thumb}
        row={row}
        Icon={Question}
        accent="gold"
        title="Who am I?"
        subtitle={best > 0 ? `Your best: ${best}` : 'Phone on your forehead'}
        chip="New · Party"
      />

      <Modal isOpen={open} onClose={requestClose} ariaLabel="Who am I game" size="sm" flush fullScreen>
        <div onPointerDownCapture={onPressCapture} className="[-webkit-tap-highlight-color:transparent] touch-manipulation relative overflow-hidden bg-gradient-to-b from-dark via-footer to-neutral-900 text-cream px-4 pt-[max(4rem,calc(env(safe-area-inset-top)+3.5rem))] pb-[max(1.5rem,env(safe-area-inset-bottom))] min-h-[100dvh] flex justify-center items-center md:py-10">
          <div className="relative w-full max-w-md md:max-w-2xl lg:max-w-3xl flex flex-col">
            <span className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-72 rounded-full bg-primary/35 blur-3xl pointer-events-none" aria-hidden="true" />
            <span className="absolute -top-10 -right-16 w-56 h-56 rounded-full bg-gold/20 blur-3xl pointer-events-none" aria-hidden="true" />

            {/* ── Start screen ── */}
            {phase === 'idle' && (
              <div className="relative text-center pt-3 md:pt-0 md:grid md:grid-cols-[1fr_1.15fr] md:gap-12 lg:gap-16 md:items-center">
                <div>
                  <motion.div
                    className="w-20 h-20 md:w-28 md:h-28 mx-auto mb-4 rounded-[28px] bg-gradient-to-br from-gold-300 to-gold text-dark flex items-center justify-center shadow-[0_14px_36px_rgba(200,150,42,0.45)]"
                    animate={reduce ? undefined : { y: [0, -6, 0], rotate: [-3, 3, -3] }}
                    transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                    aria-hidden="true"
                  >
                    <Question size={46} weight="duotone" />
                  </motion.div>
                  <span className="inline-block text-xs font-bold uppercase tracking-[0.2em] text-gold-300 bg-gold/15 border border-gold/30 rounded-full px-3 py-1 mb-2">Party game</span>
                  <h2 className="font-display text-4xl md:text-5xl font-bold text-white leading-tight">Who am I?</h2>
                  <p className="text-sm text-cream/60 mt-1 mb-4 px-6 line-clamp-2">{themed ? `A party game while ${tripTitle} gets ready` : 'Phone on your forehead. Your friends give the clues.'}</p>
                </div>
                <div className="min-w-0">
                  <p className={`${eyebrow} text-left mb-1.5`}>Deck</p>
                  <div role="radiogroup" aria-label="Word deck" className="flex flex-wrap gap-1.5 mb-3 text-left">
                    {DECK_CHOICES.map(d => {
                      const on = deck === d;
                      return (
                        <button
                          key={d}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => chooseDeck(d)}
                          className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] rounded-full px-3 py-1.5 text-xs font-bold border transition active:scale-95 ${on ? 'bg-gradient-to-b from-gold-300 to-gold text-dark border-gold-300' : 'bg-white/[0.06] border-white/15 text-cream/75 hover:bg-white/10'}`}
                        >
                          {WHO_AM_I_DECK_LABEL[d]}
                        </button>
                      );
                    })}
                  </div>

                  <p className={`${eyebrow} text-left mb-1.5`}>Round length</p>
                  <div role="radiogroup" aria-label="Round length" className="grid grid-cols-3 gap-1.5 mb-4">
                    {DURATIONS.map(s => {
                      const on = seconds === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => chooseSeconds(s)}
                          className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] rounded-lg py-2 text-sm font-extrabold tabular-nums border transition active:scale-95 ${on ? 'bg-gradient-to-b from-gold-300 to-gold text-dark border-gold-300' : 'bg-white/[0.06] border-white/15 text-cream/75 hover:bg-white/10'}`}
                        >
                          {s}s
                        </button>
                      );
                    })}
                  </div>

                  <ul className={`${glass} text-left divide-y divide-white/10 mb-4`}>
                    <li className="flex items-center gap-3 px-3 py-2.5 text-[13px] text-cream/75">
                      <span className="w-7 h-7 shrink-0 rounded-lg bg-primary/25 text-peach flex items-center justify-center"><Smiley size={16} weight="duotone" /></span>
                      <span>Hold the phone to your <strong className="text-white">forehead</strong>, screen facing your friends.</span>
                    </li>
                    <li className="flex items-center gap-3 px-3 py-2.5 text-[13px] text-cream/75">
                      <span className="w-7 h-7 shrink-0 rounded-lg bg-gold/20 text-gold-300 flex items-center justify-center"><Hand size={16} weight="duotone" /></span>
                      <span>They give clues. A friend taps the <strong className="text-white">right side</strong> for Correct, the <strong className="text-white">left side</strong> to Pass.</span>
                    </li>
                    <li className="flex items-center gap-3 px-3 py-2.5 text-[13px] text-cream/75">
                      <span className="w-7 h-7 shrink-0 rounded-lg bg-secondary/25 text-peach flex items-center justify-center"><Timer size={16} weight="duotone" /></span>
                      <span>Guess as many as you can before the <strong className="text-white">clock runs out</strong>.</span>
                    </li>
                  </ul>

                  {best > 0 && (
                    <p className="inline-flex items-center gap-1.5 text-body text-cream/70 mb-3">
                      <Trophy size={16} weight="fill" className="text-gold-300" /> Your best here <strong className="text-gold-300">{best}</strong>. Can you beat it?
                    </p>
                  )}
                  <NameField value={name} onChange={setName} onEnter={begin} />
                  <button type="button" onClick={begin} className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] ${primaryBtn}`}><Play size={18} weight="fill" /> Start playing</button>
                  <button type="button" onClick={toggleMute} className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-cream/50 hover:text-cream transition-colors">
                    {muted ? <SpeakerSlash size={14} /> : <SpeakerHigh size={14} />} Sound {muted ? 'off' : 'on'}
                  </button>
                </div>
              </div>
            )}

            {/* ── Result ── */}
            {phase === 'done' && (
              <div className="relative text-center pt-1">
                {!reduce && (r.stars >= 2 || isNewBest) && <Confetti />}
                <span className={`inline-block text-xs font-bold uppercase tracking-[0.18em] rounded-full px-3 py-1 mb-3 ${isNewBest ? 'bg-gradient-to-r from-gold-300 to-gold text-dark' : 'bg-white/10 text-cream/70 border border-white/15'}`}>
                  {isNewBest ? 'New best!' : "Time's up"}
                </span>

                <ScoreRing score={correct} reduce={reduce} max={Math.round((PER_MINUTE_RING_MAX * seconds) / 60)} />
                <p className={`${eyebrow} mt-1`}>Correct</p>

                <div className="flex justify-center gap-1.5 mt-2 mb-2" aria-label={`${r.stars} out of 3 stars`}>
                  {[1, 2, 3].map(n => (
                    <motion.span
                      key={n}
                      initial={reduce ? false : { scale: 0, rotate: -40 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ delay: 0.5 + n * 0.18, type: 'spring', stiffness: 260, damping: 12 }}
                    >
                      <Star size={32} weight="fill" className={n <= r.stars ? 'text-gold-300 drop-shadow-[0_0_10px_rgba(240,206,122,0.6)]' : 'text-white/15'} />
                    </motion.span>
                  ))}
                </div>

                <p className={`font-display text-2xl font-extrabold ${GOLD_GRAD_TEXT}`}>{r.title}</p>
                <p className="text-body text-cream/60 mt-0.5">{r.blurb}</p>
                {!isNewBest && prevBest > 0 && (
                  <p className="text-body text-gold-300 font-medium mt-1">
                    {prevBest - correct <= 2 ? `So close! Just ${prevBest - correct + 1} more to beat your best.` : `Your best here is ${prevBest}. Go get it!`}
                  </p>
                )}

                <div className="grid grid-cols-3 gap-2 mt-4 mb-3">
                  {[
                    { v: String(correct), l: 'Correct' },
                    { v: String(passed), l: 'Passed' },
                    { v: String(Math.max(best, correct)), l: 'Your best' },
                  ].map(s => (
                    <div key={s.l} className={`${glass} py-2.5`}>
                      <p className="font-display text-xl font-extrabold text-white tabular-nums">{s.v}</p>
                      <p className="text-xs font-semibold uppercase tracking-wider text-cream/50">{s.l}</p>
                    </div>
                  ))}
                </div>

                {/* Every word this round, ticked or passed */}
                {marks.length > 0 && (
                  <div className={`${glass} text-left p-3 mb-3`}>
                    <p className={`${eyebrow} mb-2`}>This round</p>
                    <ul className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 pr-1">
                      {marks.map((m, i) => (
                        <li key={i} className="flex items-center gap-2 text-body min-w-0">
                          <span className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center ${m.ok ? 'bg-emerald-400/20 text-emerald-300' : 'bg-red-400/15 text-red-300'}`} aria-hidden="true">
                            {m.ok ? <Check size={12} weight="bold" /> : <X size={12} weight="bold" />}
                          </span>
                          <span className={`truncate ${m.ok ? 'text-white' : 'text-cream/55'}`}>{m.word}</span>
                          <span className="sr-only">{m.ok ? 'guessed' : 'passed'}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Score-card preview doubles as the share button */}
                <button
                  type="button"
                  onClick={() => void share()}
                  disabled={sharing}
                  className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] ${glass} group w-full flex items-center gap-3 p-2.5 text-left hover:bg-white/10 transition-colors disabled:opacity-70 mb-3`}
                >
                  <span className="relative w-14 shrink-0 aspect-[4/5] rounded-lg overflow-hidden bg-white/10 border border-white/15">
                    {previewUrl
                      ? <img src={previewUrl} alt="Your score card" className="absolute inset-0 w-full h-full object-cover" />
                      : <span className="absolute inset-0 animate-pulse bg-white/10" aria-hidden="true" />}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold text-white">{sharing ? 'Preparing…' : 'Share your score card'}</span>
                    <span className="block text-xs text-cream/55">Post it and dare your friends to beat you.</span>
                  </span>
                  <span className="w-10 h-10 shrink-0 rounded-full bg-gradient-to-b from-primary-light to-primary text-white flex items-center justify-center group-hover:scale-105 transition-transform" aria-hidden="true">
                    <ShareNetwork size={18} weight="bold" />
                  </span>
                </button>

                <button type="button" onClick={begin} className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] ${primaryBtn} mb-3`}><ArrowCounterClockwise size={18} weight="bold" /> Play again</button>
                <button type="button" onClick={backToMenu} className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] ${ghostBtn}`}>Back to menu</button>
              </div>
            )}
          </div>
        </div>

        {/* ── Play area: get ready, countdown and the round itself (always landscape) ── */}
        {open && inStage && (
          <div
            className={`${portrait ? '' : 'fixed inset-0'} z-(--z-dialog) overflow-hidden flex flex-col bg-gradient-to-b from-dark via-footer to-[#1B130E] text-cream select-none touch-manipulation [-webkit-tap-highlight-color:transparent]`}
            style={stageStyle}
            role="group"
            aria-label="Who am I round"
          >
            <span className="absolute -top-24 left-1/3 w-96 h-72 rounded-full bg-primary/30 blur-3xl pointer-events-none" aria-hidden="true" />
            <span className="absolute -top-10 right-0 w-56 h-56 rounded-full bg-gold/15 blur-3xl pointer-events-none" aria-hidden="true" />

            {/* Top bar */}
            <div className="relative z-10 shrink-0 flex items-center gap-3 px-3 pt-2 pb-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="rounded-full bg-gold/15 border border-gold/30 text-gold-300 text-xs font-bold uppercase tracking-wider px-2.5 py-1 truncate">{deckLabel}</span>
                {phase === 'playing' && (
                  <span className="font-display text-sm font-extrabold text-white tabular-nums" aria-live="polite">
                    <span className="text-cream/50 font-bold text-xs uppercase tracking-wider mr-1.5">Correct</span>{correct}
                  </span>
                )}
              </div>
              <div className="flex-1 flex justify-center">
                {phase === 'playing' && (
                  <span
                    role="timer"
                    aria-label={`${Math.max(0, timeLeft)} seconds left`}
                    className={`font-display text-3xl font-extrabold tabular-nums leading-none ${low ? 'text-red-300 animate-pulse' : 'text-gold-300'}`}
                  >
                    {Math.max(0, timeLeft)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {phase === 'playing' && (
                  <button type="button" data-nofx onClick={() => setPaused(true)} className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] ${iconBtnSm}`} aria-label="Pause">
                    <Pause size={16} weight="fill" />
                  </button>
                )}
                <button type="button" onClick={toggleMute} className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] ${iconBtnSm}`} aria-label={muted ? 'Turn sound on' : 'Turn sound off'}>
                  {muted ? <SpeakerSlash size={16} /> : <SpeakerHigh size={16} />}
                </button>
                <button type="button" onClick={requestClose} className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] ${iconBtnSm}`} aria-label="Quit round">
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Get ready */}
            {phase === 'ready' && (
              <div className="relative flex-1 min-h-0 flex flex-col items-center justify-center text-center px-6 gap-3">
                <Smiley size={56} weight="duotone" className="text-gold-300" aria-hidden="true" />
                <h2 className="font-display text-3xl font-bold text-white leading-tight">Phone on your forehead</h2>
                <p className="text-body text-cream/65 max-w-md">
                  Screen facing your friends, turned sideways. They tap the <strong className="text-white">right</strong> side for Correct and the <strong className="text-white">left</strong> side to Pass.
                </p>
                {portrait && <p className="text-xs text-gold-300">Tip: turn your phone sideways so the word fills the screen.</p>}
                <button type="button" onClick={startCountdown} className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] ${primaryBtn} !w-auto px-8 mt-1`}>
                  <Play size={18} weight="fill" /> I'm ready
                </button>
              </div>
            )}

            {/* 3-2-1-Go */}
            {phase === 'countdown' && (
              <div className="relative flex-1 min-h-0 flex items-center justify-center" aria-live="assertive">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={countdown}
                    initial={reduce ? false : { scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reduce ? 0 : 0.25 }}
                    className={`font-display text-[min(40dvh,40dvw)] font-extrabold leading-none ${GOLD_GRAD_TEXT}`}
                  >
                    {countdown > 0 ? countdown : 'Go!'}
                  </motion.p>
                </AnimatePresence>
              </div>
            )}

            {/* The round: two big tap halves with the word on top */}
            {phase === 'playing' && (
              <div className="relative flex-1 min-h-0 flex">
                <button
                  type="button"
                  data-nofx
                  onPointerDown={e => { e.preventDefault(); mark(false); }}
                  onKeyDown={e => { if (e.key === 'Enter') mark(false); }}
                  className="min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] flex-1 relative bg-danger-fg/[0.07] active:bg-danger-fg/25 transition-colors flex items-end justify-start p-4 outline-none focus-visible:ring-2 focus-visible:ring-red-300/70 focus-visible:ring-inset"
                  aria-label="Pass this word"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-red-200/70"><ArrowLeft size={14} weight="bold" /> Pass</span>
                </button>
                <button
                  type="button"
                  data-nofx
                  onPointerDown={e => { e.preventDefault(); mark(true); }}
                  onKeyDown={e => { if (e.key === 'Enter') mark(true); }}
                  className="min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] flex-1 relative border-l border-white/10 bg-emerald-400/[0.08] active:bg-emerald-400/25 transition-colors flex items-end justify-end p-4 outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/70 focus-visible:ring-inset"
                  aria-label="Mark this word correct"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-emerald-200/80">Correct <ArrowRight size={14} weight="bold" /></span>
                </button>

                {/* Colour flash on the half that was tapped */}
                {!reduce && (
                  <AnimatePresence>
                    {flash && (
                      <motion.span
                        key={flash.id}
                        initial={{ opacity: 0.55 }}
                        animate={{ opacity: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.35 }}
                        className={`absolute top-0 bottom-0 w-1/2 pointer-events-none ${flash.ok ? 'right-0 bg-emerald-400' : 'left-0 bg-danger-fg'}`}
                        aria-hidden="true"
                      />
                    )}
                  </AnimatePresence>
                )}

                <BigWord word={current} reduce={reduce} />
              </div>
            )}

            {/* Paused */}
            {phase === 'playing' && paused && (
              <div className="absolute inset-0 z-20 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center text-center gap-3 px-6" role="dialog" aria-label="Paused">
                <p className={`font-display text-4xl font-extrabold ${GOLD_GRAD_TEXT}`}>Paused</p>
                <p className="text-body text-cream/60">The word is hidden while the clock is stopped.</p>
                <button type="button" onClick={() => setPaused(false)} className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] ${primaryBtn} !w-auto px-8`}><Play size={18} weight="fill" /> Resume</button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
