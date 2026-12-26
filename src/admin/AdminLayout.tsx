import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  CalendarCheck,
  House as Home,
  Briefcase,
  BookOpen,
  ChatCircle as MessageCircle,
  SignOut as LogOut,
  List as Menu,
  X,
  CaretDown as ChevronDown,
  FileText,
  ListChecks,
  CaretDoubleLeft as ChevronsLeft,
  CaretDoubleRight as ChevronsRight,
  Users,
  AddressBook,
  DotsSixVertical as GripVertical,
  ChartBar as BarChart3,
  Images,
  Swatches,
  Coins,
  IdentificationCard,
  GameController,
  Key,
  UserPlus,
  UserCircle,
  PencilSimpleLine,
} from '@phosphor-icons/react';
import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useDragControls, useReducedMotion } from 'framer-motion';
import { useAuth } from '../context/useAuth';
import { useSalesName } from './useSalesName';
import { SALES_NAV_LABELS } from '../context/permissions';
import type { AdminRole } from '../context/permissions';
import NotificationsPanel from './NotificationsPanel';
import SalesBottomNav from './SalesBottomNav';
import { useNavBadges, badgeLabel } from './useNavBadges';
import NavBadge, { NavDot } from './NavBadge';
import ChangePasswordModal from './ChangePasswordModal';
import { peekPasswordResetFlag, clearPasswordResetFlag } from '../context/passwordReset';
import PushNotificationToggle from './PushNotificationToggle';
import ScrollToTopButton from '../components/layout/ScrollToTopButton';
import { useScrollRestoration } from '../hooks/useScrollRestoration';
import { sweepAbandonedDraftUploads, discardAllDrafts, hasAnyDraft } from '../hooks/useSessionDraft';
import type { TripHighlightIconType } from '../constants/tripHighlightIcons';
import { useBranding, brandingImgFallback } from '../hooks/useBranding';
import { useConfirm } from '../components/ui/useConfirm';

interface AdminNavItemDef {
  to: string;
  icon: TripHighlightIconType;
}

// Single source of truth for what each nav item links to / shows as an
// icon. Order and top-level-vs-grouped placement are handled separately
// below (NAV_ORDER_STORAGE_KEY) so the admin can drag any item — including
// "Dashboard" itself — anywhere they like.
const NAV_ITEM_DEFS: Record<string, AdminNavItemDef> = {
  Dashboard: { to: '/admin/dashboard', icon: Home },
  'Upcoming Trips': { to: '/admin/trips', icon: Briefcase },
  'Completed Trips': { to: '/admin/albums', icon: BookOpen },
  'Trip Finance': { to: '/admin/trip-finance', icon: Coins },
  'Home Page': { to: '/admin/home', icon: Images },
  'About Page': { to: '/admin/about', icon: FileText },
  'Trip Leaders': { to: '/admin/trip-leaders', icon: Users },
  'Travel Cards': { to: '/admin/travel-cards', icon: IdentificationCard },
  Enquiries: { to: '/admin/enquiries', icon: MessageCircle },
  Waitlist: { to: '/admin/waitlist', icon: ListChecks },
  Travellers: { to: '/admin/travellers', icon: AddressBook },
  Accounts: { to: '/admin/accounts', icon: UserCircle },
  'Change Requests': { to: '/admin/change-requests', icon: PencilSimpleLine },
  Reports: { to: '/admin/reports', icon: BarChart3 },
  Salespeople: { to: '/admin/salespeople', icon: UserPlus },
  'Referral Payouts': { to: '/admin/referrals', icon: Coins },
  'Logo Studio': { to: '/admin/logo-studio', icon: Swatches },
  Games: { to: '/admin/games', icon: GameController },
  'Christmas Theme': { to: '/admin/christmas', icon: Swatches },
};

// Sidebar layout, grouped by default: "Dashboard" stays a standalone link at
// the top, and everything else sits under a section (TRIPS, CUSTOMERS, ...).
// For admins the sections fold away and remember whether each is open. The admin can still drag
// any item to reorder it, or into a different section — the groups themselves
// (names/icons/order) are fixed, only which items sit where is remembered.
interface NavGroupDef {
  id: string;
  label: string;
  items: string[];
}

const DEFAULT_TOP_ITEMS = ['Dashboard'];

// Sections follow the day-to-day workflow: run the trips, look after the
// people booking them, handle the money, and finally the public website and
// its branding (touched least often, so it sits last).
const NAV_GROUPS: NavGroupDef[] = [
  { id: 'trips', label: 'Trips', items: ['Upcoming Trips', 'Completed Trips', 'Trip Leaders', 'Travel Cards'] },
  { id: 'customers', label: 'Customers', items: ['Enquiries', 'Waitlist', 'Travellers', 'Accounts', 'Change Requests'] },
  { id: 'business', label: 'Business', items: ['Trip Finance', 'Reports', 'Salespeople', 'Referral Payouts'] },
  { id: 'website', label: 'Website', items: ['Home Page', 'About Page', 'Games', 'Logo Studio', 'Christmas Theme'] },
];

interface NavOrder {
  top: string[];
  groups: Record<string, string[]>;
}

// Bumped (v3) on purpose whenever the default arrangement changes: a saved
// order from an older version would otherwise keep overriding the new layout
// for everyone who had ever opened the admin.
const NAV_ORDER_STORAGE_KEY = 'admin-sidebar-order-v3';

// A sales login only gets a handful of sidebar items (see permissions.ts), and
// keeps its own saved order so it never mixes with an admin's on a shared device.
const navKeyFor = (role: AdminRole | null) => (role === 'sales' ? `${NAV_ORDER_STORAGE_KEY}-sales` : NAV_ORDER_STORAGE_KEY);
const navLabelAllowed = (role: AdminRole | null, label: string) => role !== 'sales' || SALES_NAV_LABELS.has(label);

function defaultNavOrder(role: AdminRole | null): NavOrder {
  return {
    top: DEFAULT_TOP_ITEMS.filter(l => navLabelAllowed(role, l)),
    groups: Object.fromEntries(NAV_GROUPS.map(g => [g.id, g.items.filter(l => navLabelAllowed(role, l))])),
  };
}

// Reads the admin's saved arrangement, dropping any labels that no longer
// exist (e.g. a page was removed in a later update) and putting any new ones
// back into their default spot — so a stale saved order never hides a real
// nav item.
function loadNavOrder(role: AdminRole | null): NavOrder {
  try {
    const raw = window.localStorage.getItem(navKeyFor(role));
    if (!raw) return defaultNavOrder(role);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.top) || typeof parsed?.groups !== 'object' || !parsed.groups) return defaultNavOrder(role);

    const known = new Set(Object.keys(NAV_ITEM_DEFS).filter(l => navLabelAllowed(role, l)));
    const seen = new Set<string>();
    const dedupeKnown = (labels: unknown): string[] =>
      Array.isArray(labels)
        ? labels.filter((l): l is string => typeof l === 'string' && known.has(l) && !seen.has(l) && (seen.add(l), true))
        : [];

    const order: NavOrder = { top: dedupeKnown(parsed.top), groups: {} };
    for (const g of NAV_GROUPS) order.groups[g.id] = dedupeKnown(parsed.groups[g.id]);

    for (const label of known) {
      if (seen.has(label)) continue;
      const home = NAV_GROUPS.find(g => g.items.includes(label));
      (home ? order.groups[home.id] : order.top).push(label);
    }

    if (!order.top.includes(GROUP_FALLBACK_TOP) && !Object.values(order.groups).some(l => l.includes(GROUP_FALLBACK_TOP))) {
      order.top.unshift(GROUP_FALLBACK_TOP);
    }
    return order;
  } catch {
    return defaultNavOrder(role);
  }
}

// Dashboard must always be reachable somewhere; this is where it goes if a
// corrupted saved order somehow lost it.
const GROUP_FALLBACK_TOP = 'Dashboard';

function saveNavOrder(order: NavOrder, role: AdminRole | null) {
  try {
    window.localStorage.setItem(navKeyFor(role), JSON.stringify(order));
  } catch {
    // Storage unavailable (private browsing, etc.) — order still works for
    // this session, it just won't persist.
  }
}

// Which sidebar sections (admins only) are open. Every section stays as the
// person left it, open or closed, until they change it themselves.
const NAV_OPEN_KEY = 'admin-sidebar-open-sections';

function readOpenSections(): string[] | null {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(NAV_OPEN_KEY) ?? 'null');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : null;
  } catch {
    return null;
  }
}

function writeOpenSections(ids: string[]) {
  try {
    window.localStorage.setItem(NAV_OPEN_KEY, JSON.stringify(ids));
  } catch {
    // Storage unavailable — sections still open and close for this session.
  }
}

// Where the sidebar menu was scrolled to. Every admin page renders its own
// AdminLayout (and the mobile drawer unmounts when closed), so without this the
// menu would jump back to the top each time. Kept in memory and sessionStorage.
const NAV_SCROLL_KEY = 'admin-sidebar-scroll';
let savedNavScroll: number | null = null;

function readNavScroll(): number | null {
  if (savedNavScroll !== null) return savedNavScroll;
  try {
    const raw = window.sessionStorage.getItem(NAV_SCROLL_KEY);
    const n = raw === null ? NaN : Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

function writeNavScroll(top: number) {
  savedNavScroll = top;
  try {
    window.sessionStorage.setItem(NAV_SCROLL_KEY, String(top));
  } catch {
    // Storage unavailable — position is still kept for this page view.
  }
}

interface AdminLayoutProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
  // Page-level (non-modal) admin screens like About/Why Ulaa have no
  // save-on-close event to hook the way a modal does — the only signal
  // that something might be lost is the admin trying to navigate away.
  // If provided, this is checked before any sidebar/logo/"View Site" link
  // navigates; returning true blocks navigation until confirmed. This
  // covers in-app (SPA) navigation only — see the beforeunload handler
  // below for tab close/refresh/typed-URL navigation.
  hasUnsavedChanges?: () => boolean;
  // Locks the page to exactly the viewport height instead of
  // letting it grow with content (min-h-screen) — used by single-card
  // editor pages (About/Founder/Why Ulaa via ContentEditorShell) so their
  // own internal scroll area is the only thing that ever scrolls. A tiny
  // rounding mismatch between the card's own max-height and the real
  // header height was otherwise enough to make the whole page scroll by a
  // few px, dragging a sticky element inside the card out from under the
  // top nav. Left off (default) for every other admin page, which relies
  // on ordinary page-level scrolling for content taller than the screen.
  fixedHeight?: boolean;
  // Whether this page's content has finished loading, for the scroll
  // restoration below — pass the page's own `!loading` (or similar) if it
  // renders a shorter loading/skeleton state before its real content;
  // restoring against that shorter height would land short of the saved
  // position. Defaults to true for pages that render at full height
  // immediately (most editor/list pages with no async loading step).
  scrollRestorationReady?: boolean;
}

interface SidebarContentProps {
  userEmail?: string;
  salesName: string | null;
  initial: string;
  onNavigate: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  guardNavigate?: (e: React.MouseEvent, proceed?: () => void) => void;
  onSignOut: () => void;
  /** Phone drawer only: the profile menu is hidden on phones, so "Change password" lives here instead. */
  onChangePassword?: () => void;
}

interface DragTarget {
  /** 'top' for the ungrouped list, otherwise a NAV_GROUPS id. */
  list: string;
  label?: string;
}

function LogoLink({ to, href, ...rest }: { to?: string; href?: string; className: string; onClick?: (e: React.MouseEvent) => void; children: ReactNode }) {
  return href ? <a href={href} {...rest} /> : <Link to={to ?? '/'} {...rest} />;
}

function SidebarContent({ userEmail, salesName, initial, onNavigate, collapsed = false, onToggleCollapse, guardNavigate, onSignOut, onChangePassword }: SidebarContentProps) {
  const { urls: brand } = useBranding();
  const { role } = useAuth();
  // Live "waiting for action" numbers (shared with the sales bottom bar and the menu button).
  const badges = useNavBadges();
  const badgeFor = (label: string): number =>
    (label === 'Enquiries' ? badges.enquiries : label === 'Waitlist' ? badges.waitlist : label === 'Referral Payouts' ? badges.referrals : label === 'Change Requests' ? badges.changes : label === 'Accounts' ? badges.accounts : 0) ?? 0;
  // The mobile drawer (no collapse toggle) gets larger, touch-friendly sizing;
  // the desktop sidebar stays compact so every tab fits.
  const roomy = !onToggleCollapse;
  const navRef = useRef<HTMLElement>(null);
  // Phone drawer: the drag handles are hidden until "Reorder menu" is switched on, so every row gets
  // the full width and a stray touch can't start a drag while scrolling or swiping the drawer shut.
  const [reorder, setReorder] = useState(false);

  // Put the menu back where it was left. With nothing saved yet (first visit),
  // bring the current page's link into view instead.
  useLayoutEffect(() => {
    const el = navRef.current;
    if (!el) return;
    const saved = readNavScroll();
    if (saved !== null) {
      el.scrollTop = saved;
    } else {
      el.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
    }
  }, []);
  const [navOrder, setNavOrder] = useState<NavOrder>(() => loadNavOrder(role));

  // Admins get foldable sections. A sales login has only a
  // handful of links, so its sections stay open.
  const { pathname } = useLocation();
  const foldable = role !== 'sales';
  const activeSection = NAV_GROUPS.find(g =>
    (navOrder.groups[g.id] ?? []).some(label => {
      const { to } = NAV_ITEM_DEFS[label];
      return pathname === to || pathname.startsWith(`${to}/`);
    }),
  )?.id ?? null;
  // Sections stay open or closed as the person left them. The one holding the
  // current page is opened on arrival if it was closed, so the page is visible;
  // it can still be closed by hand and stays closed while on that page.
  const [openSections, setOpenSections] = useState<string[]>(() => {
    const saved = readOpenSections() ?? [];
    return activeSection && !saved.includes(activeSection) ? [...saved, activeSection] : saved;
  });
  useEffect(() => { writeOpenSections(openSections); }, [openSections]);
  const toggleSection = (id: string) =>
    setOpenSections(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  const [draggedLabel, setDraggedLabel] = useState<string | null>(null);
  // Every row (item, plus each section's end-of-list drop slot) registers its
  // wrapper element + what dropping there means, keyed by a unique row id.
  // Hit-tested by Y position on every pointer move — this is what makes
  // dragging work with touch as well as a mouse, since native HTML5
  // drag-and-drop never fires from touch gestures on mobile browsers.
  const rowsRef = useRef<Map<string, { el: HTMLElement; target: DragTarget }>>(new Map());

  const updateOrder = (updater: (order: NavOrder) => NavOrder) => {
    setNavOrder(prev => {
      const next = updater(prev);
      saveNavOrder(next, role);
      return next;
    });
  };

  const listOf = (order: NavOrder, list: string) => (list === 'top' ? order.top : order.groups[list] ?? []);
  const withList = (order: NavOrder, list: string, items: string[]): NavOrder =>
    list === 'top' ? { ...order, top: items } : { ...order, groups: { ...order.groups, [list]: items } };

  // Keyboard equivalent of the pointer-drag reordering below — moves `label`
  // one slot up/down within its own list and announces the result, since a
  // purely visual reorder wouldn't otherwise be perceivable to a screen
  // reader user driving this via the keyboard.
  const [moveAnnouncement, setMoveAnnouncement] = useState('');
  const moveItem = (label: string, list: string, direction: -1 | 1) => {
    updateOrder(prev => {
      const arr = [...listOf(prev, list)];
      const from = arr.indexOf(label);
      if (from === -1) return prev;
      const to = from + direction;
      if (to < 0 || to >= arr.length) {
        setMoveAnnouncement(`${label} is already ${direction < 0 ? 'first' : 'last'} in this list.`);
        return prev;
      }
      [arr[from], arr[to]] = [arr[to], arr[from]];
      setMoveAnnouncement(`${label} moved to position ${to + 1} of ${arr.length}.`);
      return withList(prev, list, arr);
    });
  };

  // Moves the item currently being dragged (read fresh via draggedLabelRef,
  // not the possibly-stale `draggedLabel` closure) to just before
  // `targetLabel` within `targetList`, or to the end of that list if
  // targetLabel is omitted. Called live as the pointer moves, so a drag
  // reorders in real time rather than only on release.
  const draggedLabelRef = useRef<string | null>(null);
  const moveDraggedTo = (targetList: string, targetLabel?: string) => {
    const dragged = draggedLabelRef.current;
    if (!dragged || dragged === targetLabel) return;

    updateOrder(prev => {
      const next: NavOrder = {
        top: prev.top.filter(l => l !== dragged),
        groups: Object.fromEntries(Object.entries(prev.groups).map(([id, items]) => [id, items.filter(l => l !== dragged)])),
      };
      const dest = [...listOf(next, targetList)];
      const insertAt = targetLabel ? dest.indexOf(targetLabel) : -1;
      dest.splice(insertAt === -1 ? dest.length : insertAt, 0, dragged);
      return withList(next, targetList, dest);
    });
  };

  useEffect(() => {
    if (!draggedLabel) return;
    draggedLabelRef.current = draggedLabel;

    const findNearestRow = (y: number) => {
      let nearestKey: string | null = null;
      let nearestDist = Infinity;
      rowsRef.current.forEach((entry, key) => {
        if (entry.target.label === draggedLabel) return; // skip the row being dragged
        const rect = entry.el.getBoundingClientRect();
        const center = rect.top + rect.height / 2;
        const dist = Math.abs(center - y);
        if (dist < nearestDist) { nearestDist = dist; nearestKey = key; }
      });
      return nearestKey ? rowsRef.current.get(nearestKey)! : null;
    };

    const handleMove = (e: PointerEvent) => {
      const nearest = findNearestRow(e.clientY);
      if (nearest) moveDraggedTo(nearest.target.list, nearest.target.label);
    };
    const endDrag = () => {
      draggedLabelRef.current = null;
      setDraggedLabel(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draggedLabel]);

  const startDrag = (label: string) => (e: React.PointerEvent) => {
    if (collapsed) return;
    // Only the primary touch point / left mouse button should start a
    // drag — on iOS Safari a second, incidental pointer (e.g. a palm
    // resting on the screen) can otherwise hijack the gesture.
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggedLabel(label);
  };

  // Long-pressing a touch target on mobile normally triggers the browser's
  // own gesture handling before our JS ever sees a sustained pointermove:
  // iOS Safari pops up its text-selection "callout" menu, Android shows a
  // save/inspect context menu, and both browsers may kick off a native
  // element drag (ghost image). Any one of these swallows the touch and
  // makes the handle feel completely dead, so they're suppressed explicitly.
  const renderGrip = (label: string, list: string, size = 14) => (
    <span
      onPointerDown={startDrag(label)}
      onContextMenu={e => e.preventDefault()}
      draggable={false}
      onDragStart={e => e.preventDefault()}
      onKeyDown={e => {
        if (e.key === 'ArrowUp') { e.preventDefault(); moveItem(label, list, -1); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); moveItem(label, list, 1); }
      }}
      role="button"
      tabIndex={0}
      data-no-swipe
      aria-label={`Reorder ${label}. Use the up and down arrow keys to move it.`}
      className={`shrink-0 flex items-center justify-center ${roomy ? 'w-7 h-11' : 'w-6 h-8'} -ml-1 touch-none select-none cursor-grab active:cursor-grabbing text-dark-muted/75 hover:text-dark-muted rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
      style={{
        WebkitTouchCallout: 'none',
        WebkitUserDrag: 'none',
        WebkitTapHighlightColor: 'transparent',
      } as React.CSSProperties}
    >
      <GripVertical size={size} aria-hidden="true" />
    </span>
  );

  // One nav link row. The collapsed icon rail renders every row icon-only.
  const renderRow = (label: string, list: string) => {
    const { to, icon: Icon } = NAV_ITEM_DEFS[label];
    const count = badgeFor(label);
    return (
      <div
        key={to}
        ref={el => { if (el) rowsRef.current.set(label, { el, target: { list, label } }); else rowsRef.current.delete(label); }}
        className={`flex items-center gap-1 rounded-md ${collapsed ? 'justify-center' : ''} ${draggedLabel === label ? 'opacity-40' : ''}`}
      >
        {!collapsed && (!roomy || reorder) && renderGrip(label, list, roomy ? 14 : 12)}
        <NavLink
          to={to}
          end={label === 'Dashboard'}
          onClick={e => { guardNavigate?.(e, onNavigate); if (!e.defaultPrevented) onNavigate(); }}
          title={collapsed ? label : undefined}
          aria-label={collapsed || count > 0 ? badgeLabel(label, count) : undefined}
          className={({ isActive }) => `
            relative flex-1 flex items-center ${roomy ? 'gap-3 py-2 px-3 text-[15px]' : 'gap-2.5 py-1.5 px-2.5 text-sm'} rounded-md font-medium transition-colors min-w-0
            ${collapsed ? '!justify-center !px-0 !gap-0' : ''}
            ${isActive ? 'bg-primary text-white' : 'text-dark hover:bg-background-warm hover:text-primary'}
          `}
        >
          <Icon size={roomy ? 20 : 16} className="shrink-0" aria-hidden="true" />
          {!collapsed && <span className="truncate">{label}</span>}
          {/* Expanded: pill at the right end of the row. Icon rail: pill on the icon's corner. */}
          <NavBadge count={count} className={`ring-1 ring-white ${collapsed ? 'absolute right-1 top-0.5' : 'ml-auto shrink-0'}`} />
        </NavLink>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full">
      {/* Announces keyboard-driven reorders, which otherwise only show up
          as a visual position change. */}
      <div aria-live="polite" className="sr-only">{moveAnnouncement}</div>
      <div className={`relative flex items-center ${collapsed ? 'flex-col justify-center gap-2 px-2 py-3' : `${roomy ? 'h-16 border-b border-background-warm' : 'h-16'} justify-start pl-5 pr-16`}`}>
        {/* Admins go to Just Jini (a separate app, so a full page load); sales keep the public site. */}
        <LogoLink
          {...(role === 'admin' ? { href: '/justjini' } : { to: '/' })}
          className="inline-block shrink-0"
          onClick={guardNavigate}
        >
          {collapsed ? (
            <img src={brand.admin_icon} onError={brandingImgFallback('admin_icon')} alt="Ulaa" className="h-8 w-8 object-contain" />
          ) : (
            <img src={brand.admin_logo} onError={brandingImgFallback('admin_logo')} alt="Ulaa" className="h-11 max-w-full object-contain" />
          )}
        </LogoLink>
        {/* Collapse/expand toggle — desktop only; the mobile drawer always
            renders full-width so this callback is omitted there. */}
        {onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`shrink-0 flex items-center justify-center w-7 h-7 rounded-full border border-background-warm bg-background-warm/60 text-dark-muted hover:bg-background-warm hover:text-primary transition-colors ${
              collapsed ? '' : 'absolute right-4 top-1/2 -translate-y-1/2'
            } min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]`}
          >
            {collapsed ? <ChevronsRight size={16} aria-hidden="true" /> : <ChevronsLeft size={16} aria-hidden="true" />}
          </button>
        )}
      </div>

      <nav
        ref={navRef}
        onScroll={e => writeNavScroll(e.currentTarget.scrollTop)}
        className={`flex-1 space-y-0.5 overflow-y-auto app-scroll ${collapsed ? 'px-2' : 'px-4'}`}>
        {/* Ungrouped items (Dashboard by default). */}
        {navOrder.top.map(label => renderRow(label, 'top'))}

        {role === 'sales' && (() => {
          const links = [
            { to: '/admin/sales-desk', label: 'Daily Desk', Icon: CalendarCheck, count: badges.desk ?? 0, what: 'pending', tone: 'urgent' as const },
            { to: '/admin/referrals', label: 'My Earnings', Icon: Coins, count: badges.referrals ?? 0, what: 'ready to be paid', tone: 'good' as const },
          ];
          return (
            <div role="group" aria-label="Sales" className={collapsed ? 'pt-1.5 mt-1.5 border-t border-background-warm space-y-0.5' : roomy ? 'pt-3' : 'pt-2.5'}>
              {!collapsed && <p className={`${roomy ? 'px-3 pb-1 text-xs' : 'px-2.5 pb-1 text-xs'} font-semibold uppercase tracking-[0.14em] text-dark-muted`}>Sales</p>}
              <div className="space-y-0.5">
                {links.map(({ to, label, Icon, count, what, tone }) => (
                  <NavLink key={to} to={to} title={label} aria-label={badgeLabel(label, count, what)}
                    onClick={e => { guardNavigate?.(e, onNavigate); if (!e.defaultPrevented) onNavigate(); }}
                    className={({ isActive }) => `relative flex items-center rounded-md font-medium gap-3 ${roomy ? 'py-2 text-[15px]' : 'py-2'} ${collapsed ? 'justify-center' : 'px-3 ml-5'} ${isActive ? 'bg-primary text-white' : 'text-dark hover:bg-background-warm'}`}>
                    <Icon size={20} />{!collapsed && label}
                    <NavBadge count={count} tone={tone} className={`ring-1 ring-white ${collapsed ? 'absolute right-1 top-0.5' : 'ml-auto shrink-0'}`} />
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })()}

        {NAV_GROUPS.map(group => {
          const items = navOrder.groups[group.id] ?? [];
          // A sales login has no use for whole sections it can't open.
          if (role === 'sales' && items.length === 0) return null;

          // Collapsed icon rail has no room for section labels, so every
          // section's items are shown flat, with a thin divider between
          // sections to keep the grouping visible.
          if (collapsed) {
            if (items.length === 0) return null;
            return (
              <div key={group.id} className="pt-1.5 mt-1.5 border-t border-background-warm space-y-0.5">
                {items.map(label => renderRow(label, group.id))}
              </div>
            );
          }

          // While an item is being dragged every section opens, so it can be dropped into any of them.
          const expanded = !foldable || openSections.includes(group.id) || draggedLabel !== null;
          // Folded sections hide their rows, so the heading carries the sum of their badges.
          const groupCount = items.reduce((n, l) => n + badgeFor(l), 0);
          const headingClass = `${roomy ? 'px-3 pb-1 text-xs' : 'px-2.5 pb-1 text-xs'} font-semibold uppercase tracking-[0.14em] text-dark-muted`;

          return (
            <div key={group.id} role="group" aria-labelledby={`admin-nav-group-${group.id}`} className={foldable ? (roomy ? 'pt-1' : 'pt-1') : roomy ? 'pt-3' : 'pt-2.5'}>
              {foldable ? (
                <button
                  type="button"
                  id={`admin-nav-group-${group.id}`}
                  aria-expanded={expanded}
                  aria-controls={`admin-nav-items-${group.id}`}
                  onClick={() => toggleSection(group.id)}
                  className={`w-full flex items-center justify-between gap-2 rounded-md ${roomy ? 'px-3 py-2 text-xs' : 'px-2.5 py-1.5 text-xs'} font-semibold uppercase tracking-[0.14em] transition-colors hover:bg-background-warm hover:text-primary ${expanded ? 'text-dark' : 'text-dark-muted'} min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}
                >
                  <span>{group.label}</span>
                  <span className="flex items-center gap-1.5">
                    {!expanded && (groupCount > 0
                      ? <NavBadge count={groupCount} />
                      : <span className="tabular-nums font-medium tracking-normal opacity-70">{items.length}</span>)}
                    <ChevronDown size={roomy ? 16 : 14} aria-hidden="true" className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
                  </span>
                </button>
              ) : (
                <p id={`admin-nav-group-${group.id}`} className={headingClass}>{group.label}</p>
              )}
              {expanded && (
                <div id={`admin-nav-items-${group.id}`} className="space-y-0.5">
                  {items.map(label => renderRow(label, group.id))}
                  {/* End-of-section drop slot — lets an item be dropped at the
                      bottom of (or into an empty) section while dragging. */}
                  {draggedLabel && (
                    <div
                      ref={el => { if (el) rowsRef.current.set(`__END_${group.id}__`, { el, target: { list: group.id } }); else rowsRef.current.delete(`__END_${group.id}__`); }}
                      className="h-8 rounded-md border-2 border-dashed border-primary/30"
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
        {roomy && (
          <div className="flex items-center justify-between gap-3 px-1 pt-2 pb-3">
            <p className="text-xs text-dark-muted" aria-live="polite">{reorder ? 'Drag the handles to reorder.' : ''}</p>
            <button
              type="button"
              onClick={() => setReorder(r => !r)}
              aria-pressed={reorder}
              className="min-h-[40px] rounded-md px-3 text-sm font-semibold text-primary hover:bg-background-warm transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
            >
              {reorder ? 'Done' : 'Reorder menu'}
            </button>
          </div>
        )}
      </nav>

      <div className={`border-t border-background-warm ${collapsed ? 'p-2 flex flex-col items-center gap-2' : 'px-4 py-2.5'}`}>
        <div className={`flex items-center ${collapsed ? 'flex-col gap-2' : 'gap-2.5'}`}>
          <div
            title={collapsed ? salesName ?? userEmail : undefined}
            className={`${roomy ? 'w-9 h-9 text-sm' : 'w-7 h-7 text-xs'} rounded-full bg-primary text-white flex items-center justify-center font-display font-semibold shrink-0`}
          >
            {initial}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className={`${roomy ? 'text-xs' : 'text-xs'} leading-tight text-dark-muted`}>{role === 'sales' ? 'Sales' : 'Admin'}</p>
              <p className={`${roomy ? 'text-sm' : 'text-xs'} font-semibold leading-tight text-dark truncate`}>{salesName ?? userEmail}</p>
            </div>
          )}
          {onChangePassword && (
            <button
              type="button"
              onClick={onChangePassword}
              title="Change password"
              aria-label="Change password"
              className="shrink-0 flex items-center justify-center w-11 h-11 rounded-full text-dark-muted hover:bg-background-warm hover:text-primary transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
            >
              <Key size={22} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            title="Sign Out"
            aria-label="Sign Out"
            className={`shrink-0 flex items-center justify-center ${roomy ? 'w-11 h-11' : 'w-8 h-8'} rounded-full text-dark-muted hover:bg-background-warm hover:text-primary transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]`}
          >
            <LogOut size={roomy ? 22 : 18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

const SIDEBAR_COLLAPSED_KEY = 'admin-sidebar-collapsed';

export default function AdminLayout({ children, title, subtitle, hasUnsavedChanges, fixedHeight = false, scrollRestorationReady = true }: AdminLayoutProps) {
  const { user, role, signOut } = useAuth();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const location = useLocation();
  // Restores scroll position whenever the admin comes back to a page they'd
  // scrolled down on — e.g. drilling into a detail view/modal and going
  // back, switching sidebar tabs and returning, or a hard refresh —
  // instead of always landing back at the top. Centralized here (rather
  // than each page wiring it up individually) so every admin page gets it
  // automatically; a page with its own async loading step should pass
  // `scrollRestorationReady={!loading}` so this waits for the page's real
  // height before restoring, not a shorter loading skeleton's.
  useScrollRestoration(location.pathname, scrollRestorationReady);
  // Once per admin page load: delete images that belonged to drafts whose tab was closed without
  // saving or discarding them (see useSessionDraft).
  useEffect(() => {
    sweepAbandonedDraftUploads();
  }, []);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const mobileCloseBtnRef = useRef<HTMLButtonElement>(null);
  const dragControls = useDragControls();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (sidebarOpen) mobileCloseBtnRef.current?.focus();
  }, [sidebarOpen]);

  // Fixed-height editor pages (About/Founder/Why Ulaa) already have their
  // own internal "app-scroll" area for content, and size themselves to
  // exactly 100vh — but a sub-pixel rounding mismatch between that and the
  // real viewport height is sometimes enough to give the whole document a
  // 1px scroll range, which shows up as a stray native scrollbar running
  // the full height of the page alongside the card's own scrollbar. Since
  // these pages never intend for the body itself to scroll, force it off
  // for as long as one of them is mounted, and restore it on the way out
  // so ordinary (non-fixedHeight) admin pages keep scrolling normally.
  useEffect(() => {
    if (!fixedHeight) return;
    const html = document.documentElement;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    // Some browsers let <body>'s overflow propagate to the viewport
    // scroller, others treat <html> as the actual scrolling box — lock
    // down both so neither can pick up the sub-pixel overflow.
    html.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      html.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [fixedHeight]);

  // While the phone drawer is open the page behind it does not scroll, and Escape closes it. (Fixed-height
  // pages already lock the body above, so they are left alone to avoid restoring a stale value.)
  useEffect(() => {
    if (!sidebarOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setSidebarOpen(false); };
    window.addEventListener('keydown', handler);
    const prev = document.body.style.overflow;
    if (!fixedHeight) document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handler);
      if (!fixedHeight) document.body.style.overflow = prev;
    };
  }, [sidebarOpen, fixedHeight]);
  const [profileOpen, setProfileOpen] = useState(false);
  // Change-password dialog. Opens from the profile menu, and by itself when the
  // person arrives from a "forgot password" email (see context/passwordReset.ts).
  const [pwFromEmail, setPwFromEmail] = useState(() => peekPasswordResetFlag());
  const [pwOpen, setPwOpen] = useState(pwFromEmail);
  useEffect(() => { clearPasswordResetFlag(); }, []);
  // Desktop sidebar collapse — remembered across visits so the admin's
  // preferred layout sticks around after a refresh or new session.
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  const toggleCollapsed = () => {
    setCollapsed(prev => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // Storage unavailable (private browsing, etc.) — collapse still
        // works for this session, it just won't persist.
      }
      return next;
    });
  };

  // Tab close / refresh / typed-URL navigation away can't be intercepted
  // by React Router at all (there's no SPA navigation event to hook), so
  // this is the only way to warn for that case. Browsers ignore the
  // custom message text and show their own generic prompt, but attaching
  // the listener at all is what makes the prompt appear.
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handler = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges()) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hasUnsavedChanges]);

  // In-app (SPA) navigation away — sidebar links don't trigger a page
  // reload, so beforeunload never fires for these; this is the
  // lightweight substitute for a React Router data-router useBlocker
  // (which isn't available under the plain BrowserRouter this app uses).
  const guardNavigate = (e: React.MouseEvent, proceed?: () => void) => {
    if (!hasUnsavedChanges || !hasUnsavedChanges()) return;
    // Ctrl/Cmd/Shift-click opens another tab or window, so this page (and its changes) stays put.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    // The themed dialog answers asynchronously, so stop the link now and follow it once confirmed.
    e.preventDefault();
    const href = (e.currentTarget as HTMLElement).closest('a')?.getAttribute('href');
    // Every page that reports unsaved changes also keeps them as a draft for this browser tab,
    // so leaving is safe; what the admin should know is that nothing is on the live site yet.
    void confirm({
      title: 'Leave this page?',
      message: 'You have unsaved changes. They stay in this browser tab so you can come back to them, but they are not on the live site until you save. Leave this page anyway?',
      confirmLabel: 'Leave page',
    }).then(ok => {
      if (!ok) return;
      proceed?.();
      // Just Jini is its own HTML entry, outside this router.
      if (href === '/justjini') window.location.assign(href);
      else if (href) navigate(href);
    });
  };

  const handleSignOut = async () => {
    if (hasUnsavedChanges?.() || hasAnyDraft()) {
      const ok = await confirm({
        title: 'Sign out?',
        message: 'You have unsaved changes. Signing out discards them. Sign out anyway?',
        confirmLabel: 'Sign out',
      });
      if (!ok) return;
    }
    // Nothing unsaved should outlive the session: drop every draft this tab holds, and the
    // images uploaded only for them.
    discardAllDrafts();
    await signOut();
    navigate('/admin');
  };

  const salesName = useSalesName();
  // The menu button gets a dot when something inside the drawer needs attention. A salesperson's
  // Desk, Enquiries and Earnings are already on the bottom bar, so only Waitlist counts for them.
  const navBadges = useNavBadges();
  const menuNeedsAttention = role === 'sales'
    ? (navBadges.waitlist ?? 0) > 0
    : (navBadges.enquiries ?? 0) + (navBadges.waitlist ?? 0) + (navBadges.referrals ?? 0) + (navBadges.changes ?? 0) + (navBadges.accounts ?? 0) > 0;
  const initial = salesName?.charAt(0).toUpperCase() ?? (role === 'sales' ? 'S' : 'A');

  return (
    <div className={`bg-background flex ${fixedHeight ? 'h-screen overflow-hidden' : 'min-h-screen'}`}>
      {/* Desktop sidebar — collapses to an icon-only rail via the toggle
          button inside SidebarContent. */}
      <aside
        className={`hidden lg:flex ${collapsed ? 'w-16' : 'w-60'} bg-white border-r border-background-warm flex-col fixed inset-y-0 z-30 transition-all duration-200`}
      >
        <SidebarContent
          userEmail={user?.email} salesName={salesName}
          initial={initial}
          onNavigate={() => setSidebarOpen(false)}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapsed}
          guardNavigate={guardNavigate}
          onSignOut={handleSignOut}
        />
      </aside>

      {/* Phone / tablet menu: a side panel that glides in from the right over a fading backdrop, the same as
          the public site's menu. Portalled to <body> so no page layout can trap it. Swipe it to the right, tap
          outside, press Escape or tap the X to close. Swipes that start on a reorder handle are ignored. */}
      {createPortal(
        <AnimatePresence>
          {sidebarOpen && (
            <div className="lg:hidden fixed inset-0 z-(--z-menu)">
              <motion.div
                className="absolute inset-0 bg-black/45"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.35, ease: 'easeOut' }}
                onClick={() => setSidebarOpen(false)}
              />
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label="Admin navigation menu"
                className="absolute inset-y-0 right-0 flex w-[72%] min-w-[16rem] max-w-[17rem] flex-col bg-white shadow-warm-lg"
                style={{ touchAction: 'pan-y' }}
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={reduceMotion ? { duration: 0 } : { duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
                drag="x"
                dragListener={false}
                dragControls={dragControls}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={{ left: 0, right: 0.5 }}
                onPointerDown={e => { if (!(e.target as HTMLElement).closest('[data-no-swipe]')) dragControls.start(e); }}
                onDragEnd={(_, info) => { if (info.offset.x > 90 || info.velocity.x > 500) setSidebarOpen(false); }}
              >
                <button
                  ref={mobileCloseBtnRef}
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close navigation menu"
                  className="absolute top-[10px] right-3 z-10 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-dark hover:bg-background outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                >
                  <X size={24} aria-hidden="true" />
                </button>
                <SidebarContent
                  userEmail={user?.email} salesName={salesName} initial={initial}
                  onNavigate={() => setSidebarOpen(false)}
                  guardNavigate={guardNavigate}
                  onSignOut={handleSignOut}
                  onChangePassword={() => { setSidebarOpen(false); setPwFromEmail(false); setPwOpen(true); }}
                />
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      {/* Main */}
      <div className={`flex-1 min-w-0 ${fixedHeight ? 'h-screen overflow-hidden' : 'min-h-screen'} flex flex-col transition-all duration-200 ${collapsed ? 'lg:pl-16' : 'lg:pl-60'} pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-0 ${fixedHeight ? 'max-lg:[.nav-hidden_&]:pb-0' : ''}`}>
        {/* Top bar */}
        <header className="bg-white border-b border-background-warm px-4 sm:px-6 lg:px-8 py-4 sm:py-6 min-h-[76px] sm:min-h-[92px] flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-dark truncate">
                {/* The Dashboard heading is an easy-to-reach shortcut to Just Jini (the logo sits inside the menu on phones). */}
                {role === 'admin' && title === 'Dashboard'
                  ? <a href="/justjini" onClick={guardNavigate}>{title}</a>
                  : title}
              </h1>
              {subtitle && (
                <p className="text-sm text-dark-muted mt-0.5 hidden sm:block truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
            <PushNotificationToggle />
            <NotificationsPanel />

            {/* Desktop only: on phones the account name, change password and sign out live in the menu. */}
            <div className="relative hidden lg:block">
              <button
                onClick={() => setProfileOpen(o => !o)}
                aria-haspopup="menu"
                aria-expanded={profileOpen}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-background-warm transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
              >
                <div className="w-9 h-9 rounded-full bg-primary text-white flex items-center justify-center text-sm font-display font-semibold flex-shrink-0">
                  {initial}
                </div>
                <span className="text-sm font-medium text-dark hidden sm:inline">{role === 'sales' ? salesName ?? 'Sales' : 'Admin'}</span>
                <ChevronDown size={16} className="text-dark-muted hidden sm:inline" aria-hidden="true" />
              </button>

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setProfileOpen(false)} />
                  <div role="menu" aria-label="Admin account" className="absolute right-0 top-full mt-2 w-56 bg-white rounded-md shadow-card-hover border border-background-warm py-2 z-20">
                    <p className="px-4 py-2 text-xs text-dark-muted truncate border-b border-background-warm mb-1">{user?.email}</p>
                    <button
                      role="menuitem"
                      onClick={() => { setProfileOpen(false); setPwFromEmail(false); setPwOpen(true); }}
                      className="flex items-center gap-2 px-4 py-2 text-sm text-dark hover:bg-primary/5 hover:text-primary w-full transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                    >
                      <Key size={16} aria-hidden="true" />
                      Change password
                    </button>
                    <button
                      role="menuitem"
                      onClick={handleSignOut}
                      className="flex items-center gap-2 px-4 py-2 text-sm text-dark hover:bg-primary/5 hover:text-primary w-full transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
                    >
                      <LogOut size={16} aria-hidden="true" />
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Phones: admins open the side menu from here. A salesperson has the Account tab in the bottom bar. */}
            {role !== 'sales' && (
              <button
                onClick={() => setSidebarOpen(true)}
                aria-label={menuNeedsAttention ? 'Open navigation menu, something needs attention' : 'Open navigation menu'}
                className="relative lg:hidden flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-dark hover:bg-background flex-shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
              >
                <Menu size={24} aria-hidden="true" />
                {menuNeedsAttention && <NavDot className="absolute right-2 top-2" />}
              </button>
            )}
          </div>
        </header>

        <main className={`flex-1 min-w-0 ${fixedHeight ? 'p-0 sm:p-6 overflow-hidden flex flex-col min-h-0' : 'p-4 sm:p-6 lg:p-6'}`}>
          {children}
        </main>
      </div>

      {(role === 'sales' || role === 'admin') && <SalesBottomNav role={role} guardNavigate={guardNavigate} onMenu={() => setSidebarOpen(true)} />}
      <ScrollToTopButton leftClass="left-6" />
      <ChangePasswordModal
        isOpen={pwOpen}
        onClose={() => setPwOpen(false)}
        intro={pwFromEmail ? 'You followed a reset link. Choose a new password to finish.' : undefined}
      />
    </div>
  );
}