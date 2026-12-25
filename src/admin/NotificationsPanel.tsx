import ListSkeleton from '../components/ui/ListSkeleton';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useDragControls, useReducedMotion } from 'framer-motion';
import {
  Bell,
  X,
  EnvelopeSimpleOpen as MailCheck,
  Trash,
  Tray as Inbox,
} from '@phosphor-icons/react';
import { useToast } from '../components/ui/useToast';
import { supabase } from '../services/supabase';
import { getNotifications, getUnreadNotificationCount, markNotificationRead, markAllNotificationsRead, clearAllNotifications, markPageNotificationsRead } from '../services/api';
import { formatDate } from '../utils/utils-index';
import { REFERRAL_UPDATE_EVENT } from './enquiries/ownership';
import type { AdminNotification } from '../types/types-index';
import { safePath } from '../utils/safeUrl';

function timeAgo(dateStr: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(dateStr, { month: 'short', year: undefined });
}

// Same breakpoint as the admin side menu: below it the panel is a bottom sheet, from it up a dropdown.
const DESKTOP_QUERY = '(min-width: 1024px)';
function useIsDesktop(): boolean {
  return useSyncExternalStore(
    cb => {
      const m = window.matchMedia(DESKTOP_QUERY);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => true,
  );
}

export default function NotificationsPanel() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const panelRef = useRef<HTMLDivElement>(null);
  const isDesktop = useIsDesktop();
  const reduceMotion = useReducedMotion();
  const dragControls = useDragControls();

  // Phone sheet: the page behind it does not scroll, and Escape closes it. (Pages that already lock the
  // body, like the fixed-height editors, are left as they are.)
  useEffect(() => {
    if (!open || isDesktop) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    const alreadyLocked = document.body.style.overflow === 'hidden';
    if (!alreadyLocked) document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      if (!alreadyLocked) document.body.style.overflow = '';
    };
  }, [open, isDesktop]);

  const loadCount = () => {
    getUnreadNotificationCount().then(setUnreadCount).catch(console.error);
  };

  const loadList = async () => {
    setLoading(true);
    try {
      const data = await getNotifications();
      setItems(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Initial unread count + realtime subscription (new rows and read-state changes)
  useEffect(() => {
    loadCount();
    // Realtime sends one event per changed row, so a bulk change arrives as a burst.
    // Collect the burst and read once.
    let pending: number | undefined;
    const reloadSoon = () => {
      window.clearTimeout(pending);
      pending = window.setTimeout(() => {
        loadCount();
        // Keep an already-open panel in sync too
        if (panelRef.current) loadList();
      }, 800);
    };
    window.addEventListener('focus', loadCount);
    const timer = window.setInterval(loadCount, 60000);
    // Who is signed in, so an alert addressed to one person is only popped up for that person.
    let me = '';
    supabase.auth.getSession().then(({ data }) => { me = data.session?.user.id ?? ''; });

    const channel = supabase
      .channel('admin-notifications')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, payload => {
        if (payload.eventType === 'INSERT') {
          const item = payload.new as AdminNotification & { recipient?: string | null };
          if (item.type === 'referral_claim' || item.type === 'referral_decision') {
            // Referral pages (Referral Payouts, My Earnings, the customer page) listen for this and reload.
            window.dispatchEvent(new Event(REFERRAL_UPDATE_EVENT));
            if (item.type === 'referral_decision' && item.recipient === me) {
              toast.success(item.body || '', {
                title: item.title, duration: 15000,
                action: { label: 'Open', onClick: () => navigate(safePath(item.link) || '/admin/referrals') },
              });
            } else if (item.type === 'referral_claim') {
              toast.warning(item.body || 'A salesperson sent a referral claim', {
                title: item.title, duration: 15000,
                action: { label: 'Review', onClick: () => navigate(safePath(item.link) || '/admin/referrals') },
              });
            }
          }
          if (item.type === 'lead_follow_up_due' || item.type === 'booking_follow_up_due') {
            toast.warning(item.body || 'Follow-up due', {
              title: item.title, duration: 15000,
              action: { label: 'Open', onClick: () => navigate(safePath(item.link) || '/admin/enquiries') },
            });
          }
        }
        reloadSoon();
      })
      .subscribe();

    return () => {
      window.clearInterval(timer);
      window.clearTimeout(pending);
      window.removeEventListener('focus', loadCount);
      supabase.removeChannel(channel);
    };
  }, [navigate, toast]);

  // The page on screen is read: clear its notifications from the badge.
  useEffect(() => {
    markPageNotificationsRead(pathname, search)
      .then(getUnreadNotificationCount)
      .then(setUnreadCount)
      .catch(console.error);
  }, [pathname, search]);

  // Fetch the list the first time the panel is opened
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const data = await getNotifications();
        if (!cancelled) setItems(data);
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open]);

  const handleToggle = () => setOpen(o => !o);

  const handleItemClick = async (n: AdminNotification) => {
    setOpen(false);
    if (!n.is_read) {
      setItems(prev => prev.map(x => (x.id === n.id ? { ...x, is_read: true } : x)));
      setUnreadCount(c => Math.max(0, c - 1));
      markNotificationRead(n.id).catch(console.error);
    }
    const path = safePath(n.link);
    if (path) navigate(path);
  };

  const handleMarkAllRead = async () => {
    setItems(prev => prev.map(x => ({ ...x, is_read: true })));
    setUnreadCount(0);
    await markAllNotificationsRead().catch(console.error);
  };

  const handleClearAll = async () => {
    const before = items;
    const beforeCount = unreadCount;
    setItems([]);
    setUnreadCount(0);
    try {
      await clearAllNotifications();
    } catch (err) {
      console.error(err);
      setItems(before);
      setUnreadCount(beforeCount);
      toast.error("Couldn't clear notifications. Please try again.");
    }
  };

  // Shared by the desktop dropdown and the phone sheet.
  const actions = (
    <>
      {unreadCount > 0 && (
        <button
          onClick={handleMarkAllRead}
          className="flex items-center gap-1 text-xs font-medium text-primary hover:underline max-lg:min-h-[44px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
        >
          <MailCheck size={13} /> Mark all read
        </button>
      )}
      {items.length > 0 && (
        <button
          onClick={handleClearAll}
          className="flex items-center gap-1 text-xs font-medium text-dark-muted hover:text-primary hover:underline max-lg:min-h-[44px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
        >
          <Trash size={13} /> Clear
        </button>
      )}
    </>
  );

  const list = loading ? (
    <ListSkeleton rows={4} />
  ) : items.length === 0 ? (
    <div className="flex flex-col items-center gap-2 py-10 text-dark-muted">
      <Inbox size={22} />
      <p className="text-sm">You're all caught up.</p>
    </div>
  ) : (
    items.map(n => (
      <button
        key={n.id}
        onClick={() => handleItemClick(n)}
        className={`w-full text-left px-4 py-3 max-lg:py-3.5 border-b border-background-warm last:border-0 hover:bg-background/60 transition-colors flex gap-2.5 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${n.is_read ? '' : 'bg-primary/5'}`}
      >
        <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${n.is_read ? 'bg-transparent' : 'bg-primary'}`} />
        <div className="min-w-0 flex-1">
          <p className={`text-sm max-lg:text-[15px] truncate ${n.is_read ? 'text-dark-muted' : 'font-semibold text-dark'}`}>{n.title}</p>
          {n.body && <p className="text-xs max-lg:text-sm text-dark-muted truncate max-lg:whitespace-normal max-lg:line-clamp-2 mt-0.5">{n.body}</p>}
          <p className="text-2xs max-lg:text-xs text-dark-muted/75 mt-1">{timeAgo(n.created_at)}</p>
        </div>
      </button>
    ))
  );

  return (
    <div className="relative">
      <button
        onClick={handleToggle}
        className="relative p-2.5 rounded-full bg-background-warm text-dark hover:bg-background transition-colors max-lg:min-h-[44px] max-lg:min-w-[44px] max-lg:flex max-lg:items-center max-lg:justify-center outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
        aria-label="Notifications"
        aria-expanded={open}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-primary text-white text-2xs font-bold flex items-center justify-center leading-none">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Desktop: dropdown under the bell. */}
      {open && isDesktop && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div ref={panelRef} className="absolute right-0 top-full mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white rounded-md shadow-card-hover border border-background-warm z-20 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-background-warm">
              <p className="font-display font-semibold text-dark">Notifications</p>
              <div className="flex items-center gap-3">{actions}</div>
            </div>
            <div className="max-h-96 overflow-y-auto app-scroll">{list}</div>
          </div>
        </>
      )}

      {/* Phones and tablets (sales and admin): a sheet that rises from the bottom over a fading backdrop.
          Portalled to <body> so it sits above the header and the bottom bar. Swipe down on its top part,
          tap outside, press Escape or tap the X to close. */}
      {!isDesktop && createPortal(
        <AnimatePresence>
          {open && (
            <div className="fixed inset-0 z-(--z-menu)">
              <motion.div
                className="absolute inset-0 bg-black/45"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.3, ease: 'easeOut' }}
                onClick={() => setOpen(false)}
              />
              <motion.div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-label="Notifications"
                className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[82dvh] max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-warm-lg"
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={reduceMotion ? { duration: 0 } : { duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
                drag="y"
                dragListener={false}
                dragControls={dragControls}
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0, bottom: 0.6 }}
                onDragEnd={(_, info) => { if (info.offset.y > 80 || info.velocity.y > 500) setOpen(false); }}
              >
                {/* Grab area: the handle and title row start the swipe; the list below keeps its own scrolling. */}
                <div onPointerDown={e => dragControls.start(e)} className="shrink-0 touch-none border-b border-background-warm">
                  <div aria-hidden="true" className="mx-auto mt-2 h-1 w-10 rounded-full bg-background-warm" />
                  <div className="flex items-center justify-between gap-2 pl-4 pr-1">
                    <p className="font-display font-semibold text-dark py-2.5">Notifications</p>
                    <div className="flex items-center gap-3">
                      {actions}
                      <button
                        type="button"
                        onClick={() => setOpen(false)}
                        aria-label="Close notifications"
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-dark hover:bg-background outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                      >
                        <X size={22} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto overscroll-contain app-scroll pb-[max(env(safe-area-inset-bottom),0.5rem)]">
                  {list}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}
