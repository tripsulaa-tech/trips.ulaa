import { useRef, useState, useEffect, useMemo } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ArrowRight, Pause, Play } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { getSiteContent } from '../../services/api';
import { subscribeToTable } from '../../services/realtime';
import { DEFAULT_HOME_HERO, mergeWithDefaults } from '../../constants/home-hero';
import type { HomeHeroContent } from '../../types/types-index';
import { BUNDLED_HERO_MEDIA, resolveHeroClips } from '../../constants/home-hero-media';
import { getTestimonials } from '../../services/api';
import type { Testimonial } from '../../types/types-index';
import { siteThumbImgProps } from '../../utils/imageUrls';
import WhyULAA from './WhyULAA';
import Button from '../../components/ui/Button';
import './home-stage.css';

type Connection = EventTarget & { saveData?: boolean };

export default function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hero, setHero] = useState<HomeHeroContent>(DEFAULT_HOME_HERO);
  const [settingsReady, setSettingsReady] = useState(false);
  // Chosen once per visit. Resizing never downloads a second film.
  const [mobile] = useState(() => window.matchMedia('(max-width: 639px)').matches);
  const [posterFailed, setPosterFailed] = useState(false);
  const clips = useMemo(() => resolveHeroClips(hero), [hero]);
  const clipsKey = clips.map(c => `${c.desktopFilm}|${c.mobileFilm}`).join('~');
  const [clipIndex, setClipIndex] = useState(0);
  const [failedClips, setFailedClips] = useState<number[]>([]);
  const activeIndex = Math.min(clipIndex, clips.length - 1);
  const media = clips[activeIndex];
  const multiple = clips.length > 1;
  const film = mobile ? media.mobileFilm : media.desktopFilm;
  const [allowAutomaticMotion, setAllowAutomaticMotion] = useState(false);
  const [requestedPlayback, setRequestedPlayback] = useState<boolean | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [inView, setInView] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [hasFrame, setHasFrame] = useState(false);
  const [failed, setFailed] = useState(false);

  const [reviews, setReviews] = useState<Testimonial[]>([]);
  useEffect(() => {
    getTestimonials().then(setReviews).catch(() => {});
  }, []);
  const rating = reviews.length ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0;

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      getSiteContent<Partial<HomeHeroContent>>('home_hero')
        .then(data => { if (!cancelled) setHero(mergeWithDefaults(data)); })
        .catch(() => {})
        .finally(() => { if (!cancelled) setSettingsReady(true); });
    };
    refresh();
    const unsubscribe = subscribeToTable('site_content', refresh, 'key=eq.home_hero');
    return () => { cancelled = true; unsubscribe(); };
  }, []);

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & { connection?: Connection }).connection;
    const update = () => {
      setAllowAutomaticMotion(!motion.matches && !connection?.saveData);
      setRequestedPlayback(null);
    };
    update();
    motion.addEventListener('change', update);
    connection?.addEventListener('change', update);
    return () => {
      motion.removeEventListener('change', update);
      connection?.removeEventListener('change', update);
    };
  }, []);

  useEffect(() => {
    const updateVisibility = () => setPageVisible(!document.hidden);
    updateVisibility();
    document.addEventListener('visibilitychange', updateVisibility);
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(
      entries => setInView(entries[0].isIntersecting),
      { rootMargin: '-64px 0px 0px 0px' },
    );
    if (sectionRef.current) observer?.observe(sectionRef.current);
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  // The video list or the on/off switch changed: start again from video 1.
  const resetKey = `${clipsKey}|${hero.video_enabled}`;
  const [seenResetKey, setSeenResetKey] = useState(resetKey);
  if (seenResetKey !== resetKey) {
    setSeenResetKey(resetKey);
    setClipIndex(0);
    setFailedClips([]);
    setHasFrame(false);
    setPlaying(false);
    setFailed(false);
    setEnabled(false);
    setRequestedPlayback(null);
  }

  // Moving to the next video fades it in over its still image. A pause or
  // play the visitor chose stays in force.
  const [seenFilm, setSeenFilm] = useState(film);
  if (seenFilm !== film) {
    setSeenFilm(film);
    setHasFrame(false);
    setPlaying(false);
  }

  const posterKey = `${media.desktopPoster}|${media.mobilePoster}`;
  const [seenPosterKey, setSeenPosterKey] = useState(posterKey);
  if (seenPosterKey !== posterKey) {
    setSeenPosterKey(posterKey);
    setPosterFailed(false);
  }

  function goToClip(index: number) {
    setClipIndex(index);
  }

  // Finger swipe: left = next video, right = previous. Failed clips are skipped.
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  function stepClip(direction: 1 | -1) {
    if (!multiple) return;
    for (let step = 1; step < clips.length; step++) {
      const candidate = (activeIndex + direction * step + clips.length * step) % clips.length;
      if (!failedClips.includes(candidate)) { goToClip(candidate); return; }
    }
  }
  function onSwipeStart(e: ReactPointerEvent) {
    if (e.pointerType === 'mouse') return;
    swipeStart.current = { x: e.clientX, y: e.clientY };
  }
  function onSwipeEnd(e: ReactPointerEvent) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    stepClip(dx < 0 ? 1 : -1);
  }

  function handleEnded() {
    setPlaying(false);
    if (!multiple) return;
    const next = activeIndex + 1;
    if (next < clips.length) goToClip(next);
    else if (hero.loop) goToClip(0);
  }

  function handleError() {
    setPlaying(false);
    const failedNow = [...failedClips, activeIndex];
    setFailedClips(failedNow);
    // Skip a video that cannot load and carry on with the next working one.
    for (let step = 1; step < clips.length; step++) {
      const candidate = (activeIndex + step) % clips.length;
      if (!failedNow.includes(candidate)) { goToClip(candidate); return; }
    }
    setFailed(true);
  }

  const wantsPlayback = requestedPlayback ?? (allowAutomaticMotion && hero.autoplay);
  const shouldPlay = settingsReady && hero.video_enabled && wantsPlayback && inView && pageVisible && !failed;

  if (shouldPlay && film && !enabled) setEnabled(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !enabled) return;
    if (!shouldPlay) {
      video.pause();
      return;
    }
    // Muting before play is required by mobile autoplay policies.
    video.muted = true;
    void video.play().catch(() => {
      // Autoplay may be blocked (e.g. iOS Low Power Mode). The poster and
      // explicit Play control remain available; never hide the hero copy.
    });
    return () => video.pause();
  }, [shouldPlay, film, enabled]);

  function togglePlayback() {
    if (playing) {
      setRequestedPlayback(false);
      videoRef.current?.pause();
    } else {
      setRequestedPlayback(true);
      // Repeat play directly in the gesture if the browser blocked autoplay.
      if (enabled && videoRef.current) {
        videoRef.current.muted = true;
        void videoRef.current.play().catch(() => {});
      }
    }
  }

  return (
    <div className="ulaa-wave">
      {/* The two video outlines, as fractions of the box: phones and desktop. */}
      <svg width="0" height="0" aria-hidden="true" className="absolute">
        <clipPath id="ulaa-wave-phone" clipPathUnits="objectBoundingBox">
          <path d="M0 .12C.2-.02.4.15.62.08C.8.02.9.05 1 0V.95C.75 1.03.6.9.38.95C.2 1 .08.98 0 .93Z" />
        </clipPath>
        <clipPath id="ulaa-wave-desk" clipPathUnits="objectBoundingBox">
          <path d="M.565 0H1V.8C.964.885.911.958.845.98C.65 1.01.32 1 .19.854C.137.781.093.698.095.563C.089.438.113.313.167.25C.208.198.274.192.333.177C.429.15.512.094.565 0Z" />
        </clipPath>
      </svg>

      <div className="ulaa-wave-copy">
        <h1 className="ulaa-stage-heading">
          <span>{hero.heading_line1}</span>
          {hero.heading_highlight && <span><em>{hero.heading_highlight}</em></span>}
          {hero.heading_line2 && <span>{hero.heading_line2}</span>}
        </h1>
        {hero.subheading && <p className="ulaa-wave-text">{hero.subheading}</p>}
        <Link to="/trips" className="ulaa-wave-button">
          <Button variant="primary" size="md">{hero.cta_label} <ArrowRight size={16} aria-hidden="true" /></Button>
        </Link>
      </div>

      <div className="ulaa-wave-art">
        <section ref={sectionRef} data-home-hero className="ulaa-stage-media ulaa-wave-media" aria-label="The ULAA experience"
          onPointerDown={onSwipeStart} onPointerUp={onSwipeEnd} onPointerCancel={() => { swipeStart.current = null; }}>
        <picture className="ulaa-hero-poster" aria-hidden="true">
          <source media="(max-width: 639px)" srcSet={posterFailed ? BUNDLED_HERO_MEDIA.mobilePoster : media.mobilePoster} />
          <img src={posterFailed ? BUNDLED_HERO_MEDIA.desktopPoster : media.desktopPoster} alt="" onError={() => setPosterFailed(true)} fetchPriority="high" width={1280} height={720} />
        </picture>
        {hero.video_enabled && enabled && !failed && (
          <video
            key={film}
            ref={videoRef}
            className={`ulaa-hero-film${hasFrame ? ' is-visible' : ''}`}
            src={film}
            muted loop={hero.loop && !multiple} playsInline preload="auto"
            aria-hidden="true" tabIndex={-1}
            onPlaying={() => { setHasFrame(true); setPlaying(true); }}
            onPause={() => setPlaying(false)}
            onEnded={handleEnded}
            onError={handleError}
          />
        )}
        <div className="ulaa-hero-toolbar">
          <p>{hero.footer_text}</p>
          <div className="ulaa-hero-controls">
            {multiple && (
              <div className="ulaa-hero-dots" role="group" aria-label="Background videos">
                {clips.map((_, index) => (
                  <button key={index} type="button" className="ulaa-hero-dot outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2" onClick={() => goToClip(index)}
                    aria-label={`Show video ${index + 1} of ${clips.length}`} aria-current={index === activeIndex ? 'true' : undefined}>
                    <span />
                  </button>
                ))}
              </div>
            )}
            {hero.video_enabled && !failed && (
              <button className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2" type="button" onClick={togglePlayback} aria-label={playing ? 'Pause background video' : 'Play background video'} title={playing ? 'Pause video' : 'Play video'}>
                {playing ? <Pause size={16} weight="fill" aria-hidden="true" /> : <Play size={16} weight="fill" aria-hidden="true" />}
              </button>
            )}
          </div>
        </div>
        </section>
        {reviews.length > 0 && (
          <div className="ulaa-stage-reviews">
            <button
              type="button"
              aria-label="Read traveller reviews"
              className="absolute inset-0 cursor-pointer rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              onClick={() => document.getElementById('testimonials')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}
            />
            <div className="ulaa-stage-faces" aria-hidden="true">
              {reviews.slice(0, 3).map(r => r.photo
                ? <img key={r.id} {...siteThumbImgProps(r.photo)} alt="" />
                : <span key={r.id}>{r.name.charAt(0)}</span>)}
            </div>
            <p>Loved by our travellers</p>
            <p><strong>{rating.toFixed(1)} ★</strong> from {reviews.length} traveller {reviews.length === 1 ? 'review' : 'reviews'}</p>
          </div>
        )}
        {hero.gallery_enabled && (
          <Link to="/completed-trips" className="ulaa-wave-story" aria-label={hero.gallery_label}>
            {/* Soft dome, with the label following its curve. */}
            <svg viewBox="0 0 280 206" aria-hidden="true">
              <path className="dome" d="M0 188C24 175 40 142 40 102A100 100 0 0 1 240 102C240 142 256 175 280 188V206H0Z" />
              <path id="ulaa-story-arc" fill="none" d="M79 102A61 61 0 0 1 201 102" />
              <text><textPath href="#ulaa-story-arc" startOffset="50%" textAnchor="middle">{hero.gallery_label}</textPath></text>
            </svg>
            <span><Play size={18} weight="fill" aria-hidden="true" /></span>
          </Link>
        )}
      </div>

      <WhyULAA />
    </div>
  );
}
