// Collaboration & Income Tracker: brand deals, ad usage rights, payment
// collection and monthly income, shown as the "Collabs" tab of the Just Jini
// app (next to Invoices and Rates). Replaces the 4-tab Google Sheets blueprint:
//   Collaborations  = Master Collaboration Tracker
//   Dashboard       = Monthly Income Dashboard (April to March financial year)
//   Ad Rights       = Ad Rights Tracker (expiry reminders)
//   Brands          = Brand Database
// Only entered values are stored; every total, balance, status and expiry is
// derived by ./collabTrackerCalc so the numbers always agree with each other.
// Deals can be Paid (cash), Barter (product / stay / experience) or Hybrid (both). Barter value is
// shown beside the cash figures but never added to them, so it can't look like unpaid income.
import ListSkeleton from '../../components/ui/ListSkeleton';
import { pillBtn, pillGroupInset } from '../../components/ui/pillTabs';
import { useEffect, useMemo, useState } from 'react';
import { PencilSimple as EditIcon, Trash as Trash2, Plus } from '@phosphor-icons/react';
import Select from '../../components/ui/Select';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import DatePicker from '../../components/ui/DatePicker';
import KeyboardNavSuggestionDropdown from '../../components/ui/KeyboardNavSuggestionDropdown';
import { handleSuggestionKeyDown } from '../../components/ui/suggestionKeyNav';
import { useToast } from '../../components/ui/useToast';
import { useConfirm } from '../../components/ui/useConfirm';
import { formatPrice, formatDate } from '../../utils/utils-index';
import { FORM_INPUT_CLASS as inputClass } from '../../constants/formStyles';
import {
  getCreatorCollaborations, saveCreatorCollaboration, updateCreatorCollaboration, deleteCreatorCollaboration,
  getCreatorCollabBrands, saveCreatorCollabBrand, updateCreatorCollabBrand, deleteCreatorCollabBrand,
} from '../../services/api';
import type {
  CreatorCollaboration, CreatorCollaborationInput, CreatorCollabBrand, CreatorCollabBrandInput,
} from '../../types/types-index';
import {
  DELIVERABLE_SUGGESTIONS, AD_RIGHTS_OPTIONS, AD_RIGHTS_TYPES, AD_RIGHTS_DURATIONS, USAGE_STATUSES,
  DEAL_TYPES, DEAL_TYPE_LABELS, BARTER_STATUSES, BARTER_ITEM_SUGGESTIONS, COLLAB_STATUSES,
  totalDealValue, totalReceived, balanceDue, adRightsReceived, monthKey, monthLabel,
  adSpend, netAfterAds,
  dealType, hasBarter, barterValue, barterPending, collabStatus,
  financialYearOf, financialYearLabel, financialYearMonths, adRightsExpiry, expiryReminder, todayISO,
  type CollabStatus, type DealType, type ExpiryReminder,
} from './collabTrackerCalc';

type SubTab = 'collabs' | 'dashboard' | 'adRights' | 'brands';
const SUB_TABS: { id: SubTab; label: string; short: string }[] = [
  { id: 'collabs', label: 'Collaborations', short: 'Collabs' },
  { id: 'dashboard', label: 'Monthly Income', short: 'Income' },
  { id: 'adRights', label: 'Ad Rights', short: 'Ad Rights' },
  { id: 'brands', label: 'Brands', short: 'Brands' },
];

const TH = 'px-2.5 py-1.5 font-button font-bold text-dark-muted text-xs uppercase tracking-wide whitespace-nowrap';
const TD = 'px-2.5 py-2 whitespace-nowrap';

const PAYMENT_BADGE: Record<CollabStatus, string> = {
  Paid: 'bg-green-100 text-green-800',
  Partial: 'bg-amber-100 text-amber-800',
  'Not Received': 'bg-red-50 text-red-700',
  'Barter Received': 'bg-green-100 text-green-800',
  'Barter Pending': 'bg-amber-100 text-amber-800',
};
const DEAL_TYPE_BADGE: Record<Exclude<DealType, 'Paid'>, string> = {
  Barter: 'bg-violet-100 text-violet-800',
  Hybrid: 'bg-sky-100 text-sky-800',
};
const REMINDER_BADGE: Record<Exclude<ExpiryReminder, ''>, string> = {
  Active: 'bg-green-100 text-green-800',
  Unlimited: 'bg-green-100 text-green-800',
  'Expiring Soon': 'bg-amber-100 text-amber-800',
  Expired: 'bg-red-50 text-red-700',
};

const nullable = (v: string) => v.trim() || null;
const num = (v: string) => Math.max(0, Number(v) || 0);
const dateOrDash = (iso?: string | null) => (iso ? formatDate(iso, { month: 'short' }) : '-');

function Badge({ className, children }: { className: string; children: string }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-2xs font-button font-bold ${className}`}>{children}</span>;
}

function Field({ label, htmlFor, className = '', children }: { label: string; htmlFor?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-dark mb-1">{label}</label>
      {children}
    </div>
  );
}

// Text input with the app's themed suggestion dropdown (arrow keys + Enter), used instead of
// the browser's native <datalist> so the list matches the rest of the app. Free text still works.
function SuggestInput({ id, value, onChange, items, placeholder }: {
  id: string; value: string; onChange: (value: string) => void; items: string[]; placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(-1);
  const q = value.trim().toLowerCase();
  const matches = items.filter(i => i.toLowerCase().includes(q) && i.toLowerCase() !== q).slice(0, 6);
  const show = open && matches.length > 0;
  const pick = (v: string) => { onChange(v); setOpen(false); setIndex(-1); };
  return (
    <div className="relative">
      <input
        id={id}
        value={value}
        onChange={e => { onChange(e.target.value); setOpen(true); setIndex(-1); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={e => handleSuggestionKeyDown(e, matches, show, index, setIndex, pick, setOpen)}
        autoComplete="off"
        className={inputClass}
        placeholder={placeholder}
      />
      {show && <KeyboardNavSuggestionDropdown items={matches} activeIndex={index} onSelect={pick} />}
    </div>
  );
}

function RowActions({ onEdit, onDelete, busy, name }: { onEdit: () => void; onDelete: () => void; busy?: boolean; name: string }) {
  return (
    <div className="flex items-center gap-1 justify-end">
      <button type="button" onClick={onEdit} title="Edit" aria-label={`Edit ${name}`} className="p-1.5 rounded-md text-dark-muted hover:text-primary hover:bg-primary/5 transition-colors">
        <EditIcon size={15} aria-hidden="true" />
      </button>
      <button type="button" onClick={onDelete} disabled={busy} title="Delete" aria-label={`Delete ${name}`} className="p-1.5 rounded-md text-dark-muted hover:text-red-600 hover:bg-danger-bg transition-colors disabled:opacity-50">
        <Trash2 size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-background-warm rounded-md px-3 py-1.5 min-w-0 flex items-baseline gap-2">
      <span className="font-display text-sm font-bold text-dark whitespace-nowrap">{value}</span>
      <span className="text-xs text-dark-muted whitespace-nowrap">{label}</span>
    </div>
  );
}

const ADD_BTN = 'inline-flex items-center justify-center gap-1.5 w-full sm:w-auto shrink-0 rounded-md bg-primary px-3 py-1.5 text-xs font-button font-bold text-white hover:bg-primary-dark transition-colors';

function MobileCard({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-background-warm p-3">{children}</div>;
}

function Stat({ label, value, strong, warn }: { label: string; value: string; strong?: boolean; warn?: boolean }) {
  return (
    <div className="bg-background-warm/60 rounded-md px-1.5 py-1.5 text-center min-w-0">
      <p className={`text-sm truncate ${strong ? 'font-bold' : 'font-semibold'} ${warn ? 'text-amber-800' : 'text-dark'}`}>{value}</p>
      <p className="text-2xs text-dark-muted">{label}</p>
    </div>
  );
}

/** Small "Barter" / "Hybrid" tag shown beside a brand name. Paid deals show nothing. */
function DealTypeBadge({ c }: { c: CreatorCollaboration }) {
  const t = dealType(c);
  return t === 'Paid' ? null : <span className={`ml-1.5 align-middle inline-block rounded-full px-2 py-0.5 text-2xs font-button font-bold ${DEAL_TYPE_BADGE[t]}`}>{t}</span>;
}

/** "Barter: 2-night stay · Pending", or '' for a Paid deal. */
const barterLine = (c: CreatorCollaboration) =>
  (hasBarter(c) ? `Barter: ${c.barter_item || 'item not described'} · ${barterPending(c) ? 'Pending' : 'Received'}` : '');

// ---------------------------------------------------------------------------
// Collaboration form
// ---------------------------------------------------------------------------
interface CollabForm {
  deal_type: string; barter_item: string; barter_value: string; barter_status: string; barter_received_date: string;
  brand_name: string; campaign_name: string; contact_person: string; deliverables: string;
  go_live_date: string; content_link: string; collaboration_fee: string;
  ad_rights: string; ad_rights_type: string; ad_rights_duration: string; ad_rights_fee: string;
  usage_start_date: string; usage_status: string; renewal_fee: string;
  ad_spend: string;
  advance_received: string; other_payments_received: string; payment_due_date: string; payment_date: string;
  exclusivity_period: string; remarks: string;
}

const EMPTY_FORM: CollabForm = {
  deal_type: 'Paid', barter_item: '', barter_value: '', barter_status: 'Not Received', barter_received_date: '',
  brand_name: '', campaign_name: '', contact_person: '', deliverables: '', go_live_date: '', content_link: '', collaboration_fee: '',
  ad_rights: 'No', ad_rights_type: '', ad_rights_duration: '', ad_rights_fee: '', usage_start_date: '', usage_status: 'Not Started', renewal_fee: '', ad_spend: '',
  advance_received: '', other_payments_received: '', payment_due_date: '', payment_date: '', exclusivity_period: '', remarks: '',
};

const numStr = (n: number) => (n ? String(n) : '');

function formFrom(c: CreatorCollaboration): CollabForm {
  return {
    deal_type: dealType(c), barter_item: c.barter_item ?? '', barter_value: numStr(c.barter_value || 0),
    barter_status: c.barter_status || 'Not Received', barter_received_date: c.barter_received_date ?? '',
    brand_name: c.brand_name, campaign_name: c.campaign_name ?? '', contact_person: c.contact_person ?? '', deliverables: c.deliverables ?? '',
    go_live_date: c.go_live_date ?? '', content_link: c.content_link ?? '', collaboration_fee: numStr(c.collaboration_fee),
    ad_rights: c.ad_rights, ad_rights_type: c.ad_rights_type ?? '', ad_rights_duration: c.ad_rights_duration ?? '', ad_rights_fee: numStr(c.ad_rights_fee),
    usage_start_date: c.usage_start_date ?? '', usage_status: c.usage_status, renewal_fee: numStr(c.renewal_fee), ad_spend: numStr(c.ad_spend || 0),
    advance_received: numStr(c.advance_received), other_payments_received: numStr(c.other_payments_received),
    payment_due_date: c.payment_due_date ?? '', payment_date: c.payment_date ?? '', exclusivity_period: c.exclusivity_period ?? '', remarks: c.remarks ?? '',
  };
}

// Ad rights details only count when the deal actually includes them, so they
// are cleared otherwise rather than silently inflating the deal value. Likewise a
// Barter deal carries no cash (fees and payments are cleared), and a Paid deal
// carries no barter, so stale values from an earlier deal type never linger.
function inputFrom(f: CollabForm): CreatorCollaborationInput {
  const hasAds = f.ad_rights === 'Yes';
  const type: DealType = f.deal_type === 'Barter' || f.deal_type === 'Hybrid' ? f.deal_type : 'Paid';
  const cash = type !== 'Barter';
  const barter = type !== 'Paid';
  const barterReceived = barter && f.barter_status === 'Received';
  return {
    deal_type: type,
    barter_item: barter ? nullable(f.barter_item) : null,
    barter_value: barter ? num(f.barter_value) : 0,
    barter_status: barter ? f.barter_status : 'Not Received',
    barter_received_date: barterReceived ? f.barter_received_date || null : null,
    brand_name: f.brand_name.trim(), campaign_name: nullable(f.campaign_name), contact_person: nullable(f.contact_person),
    deliverables: nullable(f.deliverables), go_live_date: f.go_live_date || null, content_link: nullable(f.content_link),
    collaboration_fee: cash ? num(f.collaboration_fee) : 0,
    ad_rights: f.ad_rights,
    ad_rights_type: hasAds ? f.ad_rights_type || null : null,
    ad_rights_duration: hasAds ? f.ad_rights_duration || null : null,
    ad_rights_fee: hasAds && cash ? num(f.ad_rights_fee) : 0,
    usage_start_date: hasAds ? f.usage_start_date || null : null,
    usage_status: hasAds ? f.usage_status : 'Not Started',
    renewal_fee: hasAds ? num(f.renewal_fee) : 0,
    advance_received: cash ? num(f.advance_received) : 0, other_payments_received: cash ? num(f.other_payments_received) : 0,
    payment_due_date: cash ? f.payment_due_date || null : null, payment_date: cash ? f.payment_date || null : null,
    ad_spend: num(f.ad_spend),
    exclusivity_period: nullable(f.exclusivity_period), remarks: nullable(f.remarks),
  };
}

const opts = (list: string[]) => list.map(v => ({ value: v, label: v }));

// ---------------------------------------------------------------------------
export default function CollabTracker() {
  const toast = useToast();
  const confirm = useConfirm();

  const [tab, setTab] = useState<SubTab>('collabs');
  const [collabs, setCollabs] = useState<CreatorCollaboration[]>([]);
  const [brands, setBrands] = useState<CreatorCollabBrand[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [c, b] = await Promise.all([getCreatorCollaborations(), getCreatorCollabBrands()]);
        setCollabs(c);
        setBrands(b);
      } catch (err) {
        console.error(err);
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // ---- Collaboration modal ----
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CollabForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const setField = <K extends keyof CollabForm>(key: K, value: CollabForm[K]) => setForm(prev => ({ ...prev, [key]: value }));

  const openNew = () => { setEditingId(null); setForm(EMPTY_FORM); setFormOpen(true); };
  const openEdit = (c: CreatorCollaboration) => { setEditingId(c.id); setForm(formFrom(c)); setFormOpen(true); };

  const brandNames = useMemo(
    () => Array.from(new Set([...brands.map(b => b.brand_name), ...collabs.map(c => c.brand_name)])).sort((a, b) => a.localeCompare(b)),
    [brands, collabs],
  );

  // Picking a saved brand fills in its contact, so it need not be retyped.
  const onBrandChange = (value: string) => {
    const known = brands.find(b => b.brand_name.toLowerCase() === value.trim().toLowerCase());
    setForm(prev => ({ ...prev, brand_name: value, contact_person: prev.contact_person || known?.contact_person || '' }));
  };

  const preview = useMemo(() => {
    const c = inputFrom(form) as CreatorCollaboration;
    return { deal: totalDealValue(c), received: totalReceived(c), balance: balanceDue(c), status: collabStatus(c), barter: barterValue(c), spend: adSpend(c), net: netAfterAds(c) };
  }, [form]);

  const handleSaveCollab = async () => {
    if (!form.brand_name.trim()) { toast.error('Enter the brand name.'); return; }
    if (form.deal_type !== 'Paid' && !form.barter_item.trim()) { toast.error('Describe what the brand is giving in exchange.'); return; }
    setSaving(true);
    try {
      const input = inputFrom(form);
      if (editingId) {
        const saved = await updateCreatorCollaboration(editingId, input);
        setCollabs(prev => prev.map(c => (c.id === editingId ? saved : c)));
      } else {
        const saved = await saveCreatorCollaboration(input);
        setCollabs(prev => [saved, ...prev]);
      }
      setFormOpen(false);
      toast.success('Collaboration saved.');
    } catch (err) {
      console.error(err);
      toast.error("Couldn't save this collaboration.", { action: { label: 'Try again', onClick: () => { void handleSaveCollab(); } } });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCollab = async (c: CreatorCollaboration) => {
    if (!(await confirm({ message: `Delete the ${c.brand_name} collaboration? This cannot be undone.`, variant: 'danger' }))) return;
    setDeletingId(c.id);
    try {
      await deleteCreatorCollaboration(c.id);
      setCollabs(prev => prev.filter(x => x.id !== c.id));
    } catch (err) {
      console.error(err);
      toast.error("Couldn't delete this collaboration. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  // ---- Brand modal ----
  const [brandOpen, setBrandOpen] = useState(false);
  const [brandEditingId, setBrandEditingId] = useState<string | null>(null);
  const [brandForm, setBrandForm] = useState({ brand_name: '', contact_person: '', email: '', phone: '', instagram_handle: '', notes: '' });
  const [brandSaving, setBrandSaving] = useState(false);

  const openBrand = (seed: Partial<typeof brandForm>, id: string | null) => {
    setBrandEditingId(id);
    setBrandForm({ brand_name: '', contact_person: '', email: '', phone: '', instagram_handle: '', notes: '', ...seed });
    setBrandOpen(true);
  };

  const handleSaveBrand = async () => {
    const name = brandForm.brand_name.trim();
    if (!name) { toast.error('Enter the brand name.'); return; }
    if (brands.some(b => b.id !== brandEditingId && b.brand_name.toLowerCase() === name.toLowerCase())) {
      toast.error('A brand with this name already exists.');
      return;
    }
    setBrandSaving(true);
    try {
      const input: CreatorCollabBrandInput = {
        brand_name: name, contact_person: nullable(brandForm.contact_person), email: nullable(brandForm.email),
        phone: nullable(brandForm.phone), instagram_handle: nullable(brandForm.instagram_handle), notes: nullable(brandForm.notes),
      };
      if (brandEditingId) {
        const saved = await updateCreatorCollabBrand(brandEditingId, input);
        setBrands(prev => prev.map(b => (b.id === brandEditingId ? saved : b)));
      } else {
        const saved = await saveCreatorCollabBrand(input);
        setBrands(prev => [...prev, saved].sort((a, b) => a.brand_name.localeCompare(b.brand_name)));
      }
      setBrandOpen(false);
      toast.success('Brand saved.');
    } catch (err) {
      console.error(err);
      toast.error("Couldn't save this brand.");
    } finally {
      setBrandSaving(false);
    }
  };

  const handleDeleteBrand = async (b: CreatorCollabBrand) => {
    if (!(await confirm({ message: `Delete ${b.brand_name} from the brand database? Its collaborations are kept.`, variant: 'danger' }))) return;
    try {
      await deleteCreatorCollabBrand(b.id);
      setBrands(prev => prev.filter(x => x.id !== b.id));
    } catch (err) {
      console.error(err);
      toast.error("Couldn't delete this brand. Please try again.");
    }
  };

  // ---- Collaborations tab ----
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  // "Barter ..." filters look at the barter side of every deal that has one (Hybrid included);
  // the cash statuses only match deals whose badge shows that cash status.
  const matchesStatus = (c: CreatorCollaboration, f: string) => {
    if (f === 'All') return true;
    if (f === 'Barter Pending') return barterPending(c);
    if (f === 'Barter Received') return hasBarter(c) && !barterPending(c);
    return collabStatus(c) === f;
  };
  const shownCollabs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return collabs.filter(c =>
      matchesStatus(c, statusFilter)
      && (typeFilter === 'All' || dealType(c) === typeFilter)
      && (!q || `${c.brand_name} ${c.campaign_name ?? ''} ${c.barter_item ?? ''}`.toLowerCase().includes(q)));
  }, [collabs, search, statusFilter, typeFilter]);

  const kpis = useMemo(() => ({
    deals: collabs.length,
    value: collabs.reduce((s, c) => s + totalDealValue(c), 0),
    received: collabs.reduce((s, c) => s + totalReceived(c), 0),
    outstanding: collabs.reduce((s, c) => s + balanceDue(c), 0),
    barter: collabs.reduce((s, c) => s + barterValue(c), 0),
    spend: collabs.reduce((s, c) => s + adSpend(c), 0),
    barterPending: collabs.filter(barterPending).length,
    hasBarter: collabs.some(hasBarter),
  }), [collabs]);

  // ---- Dashboard tab ----
  const currentFy = financialYearOf(todayISO().slice(0, 7));
  const [fy, setFy] = useState(currentFy);
  const fyOptions = useMemo(() => {
    const years = new Set<number>([currentFy]);
    collabs.forEach(c => { const k = monthKey(c); if (k) years.add(financialYearOf(k)); });
    return Array.from(years).sort((a, b) => b - a).map(y => ({ value: y, label: financialYearLabel(y) }));
  }, [collabs, currentFy]);

  const dashboard = useMemo(() => {
    const rows = financialYearMonths(fy).map(key => {
      const inMonth = collabs.filter(c => monthKey(c) === key);
      const fees = inMonth.reduce((s, c) => s + (c.collaboration_fee || 0), 0);
      const ads = inMonth.reduce((s, c) => s + (c.ad_rights_fee || 0), 0);
      const received = inMonth.reduce((s, c) => s + totalReceived(c), 0);
      const barter = inMonth.reduce((s, c) => s + barterValue(c), 0);
      const spend = inMonth.reduce((s, c) => s + adSpend(c), 0);
      return { key, spend, net: fees + ads - spend, count: inMonth.length, fees, ads, total: fees + ads, received, outstanding: Math.max(0, fees + ads - received), barter };
    });
    const sum = (pick: (r: typeof rows[number]) => number) => rows.reduce((s, r) => s + pick(r), 0);
    return {
      rows,
      totals: { count: sum(r => r.count), fees: sum(r => r.fees), ads: sum(r => r.ads), total: sum(r => r.total), received: sum(r => r.received), outstanding: sum(r => r.outstanding), barter: sum(r => r.barter), spend: sum(r => r.spend), net: sum(r => r.net) },
    };
  }, [collabs, fy]);
  const undated = collabs.filter(c => !c.go_live_date).length;

  // ---- Ad rights tab ----
  const adRows = useMemo(() => {
    const today = todayISO();
    return collabs
      .filter(c => c.ad_rights === 'Yes')
      .map(c => ({ c, expiry: adRightsExpiry(c), reminder: expiryReminder(c, today) }))
      .sort((a, b) => (a.expiry ?? '9999-12-31').localeCompare(b.expiry ?? '9999-12-31'));
  }, [collabs]);
  const expiringSoon = adRows.filter(r => r.reminder === 'Expiring Soon').length;
  const expired = adRows.filter(r => r.reminder === 'Expired').length;

  // ---- Brands tab ----
  const brandRows = useMemo(() => {
    const stats = new Map<string, { count: number; value: number; barter: number; last: string; contact: string }>();
    collabs.forEach(c => {
      const k = c.brand_name.trim().toLowerCase();
      const s = stats.get(k) ?? { count: 0, value: 0, barter: 0, last: '', contact: '' };
      s.count += 1;
      s.value += totalDealValue(c);
      s.barter += barterValue(c);
      if ((c.go_live_date ?? '') > s.last) s.last = c.go_live_date ?? '';
      s.contact = s.contact || c.contact_person || '';
      stats.set(k, s);
    });
    const saved = brands.map(b => ({ key: b.brand_name.toLowerCase(), name: b.brand_name, brand: b as CreatorCollabBrand | null, contact: b.contact_person ?? '' }));
    const known = new Set(saved.map(r => r.key));
    const unsaved = Array.from(stats.entries()).filter(([k]) => !known.has(k)).map(([k, s]) => ({
      key: k, name: collabs.find(c => c.brand_name.trim().toLowerCase() === k)?.brand_name ?? k, brand: null as CreatorCollabBrand | null, contact: s.contact,
    }));
    return [...saved, ...unsaved]
      .map(r => ({ ...r, stats: stats.get(r.key) ?? { count: 0, value: 0, barter: 0, last: '', contact: '' } }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [collabs, brands]);

  // ---- Phone layout (below md): the same data as stacked cards, so nothing needs sideways
  // scrolling. Larger screens keep the tables above. ----
  const collabCards = (
    <div className="md:hidden space-y-2">
      {shownCollabs.map(c => {
        const status = collabStatus(c);
        const cashless = dealType(c) === 'Barter';
        const key = monthKey(c);
        const when = [
          key ? monthLabel(key) : 'No go-live date',
          cashless
            ? (c.barter_status === 'Received' && c.barter_received_date ? `Received ${dateOrDash(c.barter_received_date)}` : '')
            : status === 'Paid' ? (c.payment_date ? `Paid ${dateOrDash(c.payment_date)}` : '') : (c.payment_due_date ? `Due ${dateOrDash(c.payment_due_date)}` : ''),
        ].filter(Boolean).join(' · ');
        return (
          <MobileCard key={c.id}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium text-dark truncate">{c.brand_name}<DealTypeBadge c={c} /></p>
                {c.campaign_name && <p className="text-xs text-dark-muted truncate">{c.campaign_name}</p>}
              </div>
              <Badge className={PAYMENT_BADGE[status]}>{status}</Badge>
            </div>
            {cashless ? (
              <div className="grid grid-cols-2 gap-1.5 mt-2.5">
                <Stat label="Barter value" value={formatPrice(barterValue(c))} />
                <Stat label="Item" value={c.barter_item || '-'} />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-1.5 mt-2.5">
                  <Stat label="Deal" value={formatPrice(totalDealValue(c))} />
                  <Stat label="Received" value={formatPrice(totalReceived(c))} />
                  <Stat label="Balance" value={formatPrice(balanceDue(c))} strong warn={balanceDue(c) > 0} />
                </div>
                {hasBarter(c) && <p className="text-xs text-dark-muted mt-1.5 truncate">{barterLine(c)} · {formatPrice(barterValue(c))}</p>}
              </>
            )}
            {adSpend(c) > 0 && <p className="text-xs text-dark-muted mt-1.5">Ad spend {formatPrice(adSpend(c))} · Net after ads {formatPrice(netAfterAds(c))}</p>}
            <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-background-warm">
              <p className="text-xs text-dark-muted min-w-0 truncate">{when}</p>
              <RowActions name={c.brand_name} onEdit={() => openEdit(c)} onDelete={() => { void handleDeleteCollab(c); }} busy={deletingId === c.id} />
            </div>
          </MobileCard>
        );
      })}
    </div>
  );

  const dashboardCards = (
    <div className="md:hidden space-y-2">
      <MobileCard>
        <p className="text-xs font-button font-bold text-dark-muted uppercase tracking-wide mb-1.5">{financialYearLabel(fy)} total</p>
        <div className="grid grid-cols-3 gap-1.5">
          <Stat label="Deal value" value={formatPrice(dashboard.totals.total)} />
          <Stat label="Received" value={formatPrice(dashboard.totals.received)} />
          <Stat label="Outstanding" value={formatPrice(dashboard.totals.outstanding)} strong warn={dashboard.totals.outstanding > 0} />
        </div>
        {dashboard.totals.spend > 0 && <p className="text-xs text-dark-muted mt-1.5">Ad spend {formatPrice(dashboard.totals.spend)} · Net after ads {formatPrice(dashboard.totals.net)}</p>}
      </MobileCard>
      {dashboard.rows.filter(r => r.count > 0).map(r => (
        <MobileCard key={r.key}>
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="font-medium text-dark">{monthLabel(r.key)}</p>
            <span className="text-xs text-dark-muted">{r.count} {r.count === 1 ? 'collab' : 'collabs'}</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <Stat label="Deal value" value={formatPrice(r.total)} />
            <Stat label="Received" value={formatPrice(r.received)} />
            <Stat label="Outstanding" value={formatPrice(r.outstanding)} strong warn={r.outstanding > 0} />
          </div>
          {r.ads > 0 && <p className="text-xs text-dark-muted mt-1.5">Includes {formatPrice(r.ads)} ad rights</p>}
          {r.spend > 0 && <p className="text-xs text-dark-muted mt-1.5">Ad spend {formatPrice(r.spend)} · Net after ads {formatPrice(r.net)}</p>}
          {r.barter > 0 && <p className="text-xs text-dark-muted mt-1.5">Plus {formatPrice(r.barter)} barter (not counted above)</p>}
        </MobileCard>
      ))}
      {dashboard.totals.barter > 0 && <p className="text-center text-xs text-dark-muted">{financialYearLabel(fy)} barter value: {formatPrice(dashboard.totals.barter)}, tracked separately from cash.</p>}
      {dashboard.totals.count === 0 && <p className="text-center text-sm text-dark-muted py-4">No collaborations in this financial year.</p>}
    </div>
  );

  const adRightsCards = (
    <div className="md:hidden space-y-2">
      {adRows.map(({ c, expiry, reminder }) => (
        <MobileCard key={c.id}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium text-dark truncate">{c.brand_name}</p>
              {c.campaign_name && <p className="text-xs text-dark-muted truncate">{c.campaign_name}</p>}
            </div>
            {reminder && <Badge className={REMINDER_BADGE[reminder]}>{reminder}</Badge>}
          </div>
          <p className="text-xs text-dark-muted mt-1.5">
            {[c.ad_rights_type, c.ad_rights_duration].filter(Boolean).join(' · ') || 'Type and duration not set'}
          </p>
          <p className="text-xs text-dark-muted">
            Start {dateOrDash(c.usage_start_date)} · Expiry {c.ad_rights_duration === 'Unlimited' ? 'none' : dateOrDash(expiry)}
          </p>
          <div className="grid grid-cols-3 gap-1.5 mt-2">
            <Stat label="Fee" value={formatPrice(c.ad_rights_fee)} />
            <Stat label="Balance" value={formatPrice(Math.max(0, c.ad_rights_fee - adRightsReceived(c)))} strong />
            <Stat label="Renewal" value={c.renewal_fee ? formatPrice(c.renewal_fee) : '-'} />
          </div>
          <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-background-warm">
            <p className="text-xs text-dark-muted">{c.usage_status}</p>
            <RowActions name={c.brand_name} onEdit={() => openEdit(c)} onDelete={() => { void handleDeleteCollab(c); }} busy={deletingId === c.id} />
          </div>
        </MobileCard>
      ))}
    </div>
  );

  const brandCards = (
    <div className="md:hidden space-y-2">
      {brandRows.map(r => (
        <MobileCard key={r.key}>
          <p className="font-medium text-dark truncate">{r.name}</p>
          <div className="text-xs text-dark-muted mt-1 space-y-0.5">
            {r.contact && <p className="truncate">{r.contact}</p>}
            {r.brand?.phone && <p><a href={`tel:${r.brand.phone}`} className="text-primary">{r.brand.phone}</a></p>}
            {r.brand?.email && <p className="truncate"><a href={`mailto:${r.brand.email}`} className="text-primary">{r.brand.email}</a></p>}
            {r.brand?.instagram_handle && <p className="truncate">{r.brand.instagram_handle}</p>}
          </div>
          <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-background-warm">
            <p className="text-xs text-dark-muted">
              {r.stats.count} {r.stats.count === 1 ? 'deal' : 'deals'} · {formatPrice(r.stats.value)}{r.stats.barter > 0 && ` + ${formatPrice(r.stats.barter)} barter`}
            </p>
            {r.brand ? (
              <RowActions
                name={r.name}
                onEdit={() => openBrand({ ...r.brand, contact_person: r.brand?.contact_person ?? '', email: r.brand?.email ?? '', phone: r.brand?.phone ?? '', instagram_handle: r.brand?.instagram_handle ?? '', notes: r.brand?.notes ?? '' }, r.brand?.id ?? null)}
                onDelete={() => { if (r.brand) void handleDeleteBrand(r.brand); }}
              />
            ) : (
              <button type="button" onClick={() => openBrand({ brand_name: r.name, contact_person: r.contact }, null)} className="text-xs font-button font-semibold text-primary">
                Add details
              </button>
            )}
          </div>
        </MobileCard>
      ))}
    </div>
  );

  const emptyCell = <span className="text-dark-muted">-</span>;

  return (
    <div className="bg-white rounded-lg shadow-card p-3 sm:p-4">
      <div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 mb-3">
              <div role="tablist" aria-label="Tracker sections" className={pillGroupInset + ' !grid grid-cols-4 w-full sm:w-auto sm:!inline-flex sm:overflow-x-auto min-w-0'}>
                {SUB_TABS.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.id}
                    onClick={() => setTab(t.id)}
                    className={pillBtn(tab === t.id) + ' text-center !px-1 sm:!px-3.5'}
                  >
                    <span className="sm:hidden">{t.short}</span>
                    <span className="hidden sm:inline">{t.label}</span>
                  </button>
                ))}
              </div>
              {!loading && !loadFailed && tab === 'collabs' && (
                <button type="button" onClick={openNew} className={ADD_BTN}><Plus size={14} aria-hidden="true" /> Add Collaboration</button>
              )}
              {!loading && !loadFailed && tab === 'brands' && (
                <button type="button" onClick={() => openBrand({}, null)} className={ADD_BTN}><Plus size={14} aria-hidden="true" /> Add Brand</button>
              )}
              </div>

              {loading ? (
                <ListSkeleton rows={2} />
              ) : loadFailed ? (
                <div className="text-center text-sm py-6 text-red-600">
                  Couldn't load the tracker. Check that add_creator_collaboration_tracker.sql has been run in Supabase, then reload the page.
                </div>
              ) : tab === 'collabs' ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Kpi label="Collaborations" value={String(kpis.deals)} />
                    <Kpi label="Total deal value" value={formatPrice(kpis.value)} />
                    <Kpi label="Received" value={formatPrice(kpis.received)} />
                    <Kpi label="Outstanding" value={formatPrice(kpis.outstanding)} />
                    {kpis.spend > 0 && <Kpi label="Ad spend" value={formatPrice(kpis.spend)} />}
                    {kpis.spend > 0 && <Kpi label="Net after ads" value={formatPrice(kpis.value - kpis.spend)} />}
                    {kpis.hasBarter && <Kpi label="Barter value" value={formatPrice(kpis.barter)} />}
                    {kpis.hasBarter && <Kpi label="Barter to receive" value={String(kpis.barterPending)} />}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="search"
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      aria-label="Search collaborations"
                      placeholder="Search brand, campaign or barter item"
                      className={`${inputClass} w-full sm:w-60`}
                    />
                    <div className="w-full sm:w-36 shrink-0">
                      <Select
                        size="sm"
                        value={typeFilter}
                        onChange={setTypeFilter}
                        options={[{ value: 'All', label: 'All deal types' }, ...DEAL_TYPES.map(t => ({ value: t, label: t }))]}
                      />
                    </div>
                    <div className="w-full sm:w-40 shrink-0">
                      <Select
                        size="sm"
                        value={statusFilter}
                        onChange={setStatusFilter}
                        options={[{ value: 'All', label: 'All statuses' }, ...COLLAB_STATUSES.map(s => ({ value: s, label: s }))]}
                      />
                    </div>
                  </div>
                  {shownCollabs.length === 0 ? (
                    <div className="text-center text-dark-muted text-sm py-6">
                      {collabs.length === 0 ? 'No collaborations yet. Add your first brand deal (paid, barter or hybrid) to start tracking.' : 'No collaborations match this filter.'}
                    </div>
                  ) : (
                    <><div className="hidden md:block overflow-x-auto rounded-lg border border-background-warm">
                      <table className={`w-full text-sm ${kpis.hasBarter ? 'min-w-[780px]' : 'min-w-[680px]'}`}>
                        <thead>
                          <tr className="border-b border-background-warm text-left bg-background-warm/40">
                            <th className={TH}>Month</th><th className={TH}>Brand</th>
                            <th className={`${TH} text-right`}>Deal value</th><th className={`${TH} text-right`}>Received</th>
                            <th className={`${TH} text-right`}>Balance</th>{kpis.hasBarter && <th className={`${TH} text-right`}>Barter value</th>}<th className={TH}>Due</th><th className={TH}>Status</th><th className={TH}><span className="sr-only">Actions</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          {shownCollabs.map(c => {
                            const status = collabStatus(c);
                            const cashless = dealType(c) === 'Barter';
                            const key = monthKey(c);
                            return (
                              <tr key={c.id} className="border-b border-background-warm last:border-0 hover:bg-background-warm/30">
                                <td className={TD}>{key ? monthLabel(key) : emptyCell}</td>
                                <td className={`${TD} text-dark`}>
                                  <span className="font-medium">{c.brand_name}</span><DealTypeBadge c={c} />
                                  {c.campaign_name && <span className="block text-xs text-dark-muted">{c.campaign_name}</span>}
                                  {hasBarter(c) && <span className="block text-xs text-dark-muted">{barterLine(c)}</span>}
                                  {adSpend(c) > 0 && <span className="block text-xs text-dark-muted">Ad spend {formatPrice(adSpend(c))} · Net {formatPrice(netAfterAds(c))}</span>}
                                </td>
                                <td className={`${TD} text-right`}>{cashless ? emptyCell : formatPrice(totalDealValue(c))}</td>
                                <td className={`${TD} text-right`}>{cashless ? emptyCell : formatPrice(totalReceived(c))}</td>
                                <td className={`${TD} text-right font-semibold`}>{cashless ? emptyCell : formatPrice(balanceDue(c))}</td>
                                {kpis.hasBarter && <td className={`${TD} text-right`}>{hasBarter(c) ? formatPrice(barterValue(c)) : emptyCell}</td>}
                                <td className={`${TD} text-dark-muted`}>{cashless ? (c.barter_status === 'Received' ? dateOrDash(c.barter_received_date) : emptyCell) : status === 'Paid' ? dateOrDash(c.payment_date) : dateOrDash(c.payment_due_date)}</td>
                                <td className={TD}><Badge className={PAYMENT_BADGE[status]}>{status}</Badge></td>
                                <td className={TD}><RowActions name={c.brand_name} onEdit={() => openEdit(c)} onDelete={() => { void handleDeleteCollab(c); }} busy={deletingId === c.id} /></td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>{collabCards}</>
                  )}
                </div>
              ) : tab === 'dashboard' ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="hidden sm:block text-xs text-dark-muted">Counted by go-live month. Barter value is shown on its own and is not part of deal value, received or outstanding.</p>
                    <div className="w-full sm:w-36 shrink-0">
                      <Select size="sm" value={fy} onChange={setFy} options={fyOptions} />
                    </div>
                  </div>
                  <><div className="hidden md:block overflow-x-auto rounded-lg border border-background-warm">
                    <table className="w-full text-sm min-w-[1000px]">
                      <thead>
                        <tr className="border-b border-background-warm text-left bg-background-warm/40">
                          <th className={TH}>Month</th><th className={`${TH} text-right`}>Collabs</th><th className={`${TH} text-right`}>Collab fees</th>
                          <th className={`${TH} text-right`}>Ad rights</th><th className={`${TH} text-right`}>Deal value</th>
                          <th className={`${TH} text-right`}>Received</th><th className={`${TH} text-right`}>Outstanding</th>
                          <th className={`${TH} text-right`}>Barter value</th>
                          <th className={`${TH} text-right`}>Ad spend</th><th className={`${TH} text-right`}>Net after ads</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboard.rows.map(r => (
                          <tr key={r.key} className={`border-b border-background-warm ${r.count === 0 ? 'text-dark-muted' : 'text-dark'}`}>
                            <td className={`${TD} font-medium`}>{monthLabel(r.key)}</td>
                            <td className={`${TD} text-right`}>{r.count}</td>
                            <td className={`${TD} text-right`}>{formatPrice(r.fees)}</td>
                            <td className={`${TD} text-right`}>{formatPrice(r.ads)}</td>
                            <td className={`${TD} text-right`}>{formatPrice(r.total)}</td>
                            <td className={`${TD} text-right`}>{formatPrice(r.received)}</td>
                            <td className={`${TD} text-right ${r.outstanding > 0 ? 'text-amber-800 font-semibold' : ''}`}>{formatPrice(r.outstanding)}</td>
                            <td className={`${TD} text-right`}>{r.barter > 0 ? formatPrice(r.barter) : emptyCell}</td>
                            <td className={`${TD} text-right`}>{r.spend > 0 ? formatPrice(r.spend) : emptyCell}</td>
                            <td className={`${TD} text-right`}>{formatPrice(r.net)}</td>
                          </tr>
                        ))}
                        <tr className="bg-background-warm/60 font-bold text-dark">
                          <td className={TD}>Total</td>
                          <td className={`${TD} text-right`}>{dashboard.totals.count}</td>
                          <td className={`${TD} text-right`}>{formatPrice(dashboard.totals.fees)}</td>
                          <td className={`${TD} text-right`}>{formatPrice(dashboard.totals.ads)}</td>
                          <td className={`${TD} text-right`}>{formatPrice(dashboard.totals.total)}</td>
                          <td className={`${TD} text-right`}>{formatPrice(dashboard.totals.received)}</td>
                          <td className={`${TD} text-right`}>{formatPrice(dashboard.totals.outstanding)}</td>
                          <td className={`${TD} text-right`}>{formatPrice(dashboard.totals.barter)}</td>
                          <td className={`${TD} text-right`}>{formatPrice(dashboard.totals.spend)}</td>
                          <td className={`${TD} text-right`}>{formatPrice(dashboard.totals.net)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>{dashboardCards}</>
                  {undated > 0 && (
                    <p className="text-xs text-amber-800">
                      {undated} {undated === 1 ? 'collaboration has' : 'collaborations have'} no go-live date and {undated === 1 ? 'is' : 'are'} left out of these months.
                    </p>
                  )}
                </div>
              ) : tab === 'adRights' ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Kpi label="With ad rights" value={String(adRows.length)} />
                    <Kpi label="Expiring in 30 days" value={String(expiringSoon)} />
                    <Kpi label="Expired" value={String(expired)} />
                  </div>
                  {adRows.length === 0 ? (
                    <div className="text-center text-dark-muted text-sm py-6">
                      No ad rights yet. Set "Ad Rights" to Yes on a collaboration to track its usage and expiry here.
                    </div>
                  ) : (
                    <><div className="hidden md:block overflow-x-auto rounded-lg border border-background-warm">
                      <table className="w-full text-sm min-w-[980px]">
                        <thead>
                          <tr className="border-b border-background-warm text-left bg-background-warm/40">
                            <th className={TH}>Brand</th><th className={TH}>Type</th><th className={TH}>Start</th><th className={TH}>Duration</th>
                            <th className={TH}>Expiry</th><th className={`${TH} text-right`}>Fee</th><th className={`${TH} text-right`}>Balance</th>
                            <th className={`${TH} text-right`}>Renewal fee</th><th className={TH}>Usage</th><th className={TH}>Reminder</th><th className={TH}><span className="sr-only">Actions</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          {adRows.map(({ c, expiry, reminder }) => (
                            <tr key={c.id} className="border-b border-background-warm last:border-0 hover:bg-background-warm/30">
                              <td className={`${TD} font-medium text-dark`}>{c.brand_name}{c.campaign_name && <span className="text-dark-muted font-normal"> &middot; {c.campaign_name}</span>}</td>
                              <td className={`${TD} text-dark-muted`}>{c.ad_rights_type || emptyCell}</td>
                              <td className={`${TD} text-dark-muted`}>{dateOrDash(c.usage_start_date)}</td>
                              <td className={`${TD} text-dark-muted`}>{c.ad_rights_duration || emptyCell}</td>
                              <td className={`${TD} text-dark-muted`}>{c.ad_rights_duration === 'Unlimited' ? 'None' : dateOrDash(expiry)}</td>
                              <td className={`${TD} text-right`}>{formatPrice(c.ad_rights_fee)}</td>
                              <td className={`${TD} text-right font-semibold`}>{formatPrice(Math.max(0, c.ad_rights_fee - adRightsReceived(c)))}</td>
                              <td className={`${TD} text-right text-dark-muted`}>{c.renewal_fee ? formatPrice(c.renewal_fee) : '-'}</td>
                              <td className={`${TD} text-dark-muted`}>{c.usage_status}</td>
                              <td className={TD}>{reminder ? <Badge className={REMINDER_BADGE[reminder]}>{reminder}</Badge> : emptyCell}</td>
                              <td className={TD}><RowActions name={c.brand_name} onEdit={() => openEdit(c)} onDelete={() => { void handleDeleteCollab(c); }} busy={deletingId === c.id} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>{adRightsCards}</>
                  )}
                  <p className="text-xs text-dark-muted">
                    Unlimited usage never expires on its own, so track its terms in the contract. Payments are applied to the collaboration fee first, and only the excess counts toward the ad rights fee.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {brandRows.length === 0 ? (
                    <div className="text-center text-dark-muted text-sm py-6">No brands yet.</div>
                  ) : (
                    <><div className="hidden md:block overflow-x-auto rounded-lg border border-background-warm">
                      <table className="w-full text-sm min-w-[940px]">
                        <thead>
                          <tr className="border-b border-background-warm text-left bg-background-warm/40">
                            <th className={TH}>Brand</th><th className={TH}>Contact</th><th className={TH}>Phone</th><th className={TH}>Email</th>
                            <th className={TH}>Instagram</th><th className={`${TH} text-right`}>Deals</th><th className={`${TH} text-right`}>Deal value</th><th className={`${TH} text-right`}>Barter value</th>
                            <th className={TH}>Last live</th><th className={TH}><span className="sr-only">Actions</span></th>
                          </tr>
                        </thead>
                        <tbody>
                          {brandRows.map(r => (
                            <tr key={r.key} className="border-b border-background-warm last:border-0 hover:bg-background-warm/30">
                              <td className={`${TD} font-medium text-dark`}>{r.name}</td>
                              <td className={`${TD} text-dark-muted`}>{r.contact || emptyCell}</td>
                              <td className={`${TD} text-dark-muted`}>{r.brand?.phone || emptyCell}</td>
                              <td className={`${TD} text-dark-muted`}>{r.brand?.email || emptyCell}</td>
                              <td className={`${TD} text-dark-muted`}>{r.brand?.instagram_handle || emptyCell}</td>
                              <td className={`${TD} text-right`}>{r.stats.count}</td>
                              <td className={`${TD} text-right`}>{formatPrice(r.stats.value)}</td>
                              <td className={`${TD} text-right`}>{r.stats.barter > 0 ? formatPrice(r.stats.barter) : emptyCell}</td>
                              <td className={`${TD} text-dark-muted`}>{dateOrDash(r.stats.last)}</td>
                              <td className={TD}>
                                {r.brand ? (
                                  <RowActions
                                    name={r.name}
                                    onEdit={() => openBrand({ ...r.brand, contact_person: r.brand?.contact_person ?? '', email: r.brand?.email ?? '', phone: r.brand?.phone ?? '', instagram_handle: r.brand?.instagram_handle ?? '', notes: r.brand?.notes ?? '' }, r.brand?.id ?? null)}
                                    onDelete={() => { if (r.brand) void handleDeleteBrand(r.brand); }}
                                  />
                                ) : (
                                  <button type="button" onClick={() => openBrand({ brand_name: r.name, contact_person: r.contact }, null)} className="text-xs font-button font-semibold text-primary hover:text-primary-dark">
                                    Add details
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>{brandCards}</>
                  )}
                </div>
              )}
      </div>

      {/* ---- Collaboration form ---- */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Collaboration' : 'Add Collaboration'}
        size="lg"
        mobileFullScreen
        compactHeader
        footer={
          <div className="flex justify-end gap-2 max-sm:[&>button]:flex-1">
            <Button variant="ghost" size="sm" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={() => { void handleSaveCollab(); }} loading={saving}>Save</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Field label="Deal Type" htmlFor="cc-dealtype">
            <Select
              inputId="cc-dealtype"
              value={form.deal_type}
              onChange={v => setField('deal_type', v)}
              options={DEAL_TYPES.map(t => ({ value: t, label: DEAL_TYPE_LABELS[t] }))}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Brand Name *" htmlFor="cc-brand">
              <SuggestInput id="cc-brand" value={form.brand_name} onChange={onBrandChange} items={brandNames} placeholder="e.g. Brand A" />
            </Field>
            <Field label="Campaign Name" htmlFor="cc-campaign">
              <input id="cc-campaign" value={form.campaign_name} onChange={e => setField('campaign_name', e.target.value)} className={inputClass} />
            </Field>
            <Field label="Contact Person" htmlFor="cc-contact">
              <input id="cc-contact" value={form.contact_person} onChange={e => setField('contact_person', e.target.value)} className={inputClass} />
            </Field>
            <Field label="Deliverables" htmlFor="cc-deliverables">
              <SuggestInput id="cc-deliverables" value={form.deliverables} onChange={v => setField('deliverables', v)} items={DELIVERABLE_SUGGESTIONS} placeholder="e.g. 1 Reel + 2 Stories" />
            </Field>
            <Field label="Go Live Date" htmlFor="cc-golive">
              <DatePicker id="cc-golive" value={form.go_live_date} onChange={v => setField('go_live_date', v)} placeholder="Select date" />
            </Field>
            <Field label="Content Link" htmlFor="cc-link">
              <input id="cc-link" type="url" value={form.content_link} onChange={e => setField('content_link', e.target.value)} className={inputClass} placeholder="https://" />
            </Field>
          </div>

          {form.deal_type !== 'Paid' && (
            <div className="space-y-3 bg-background-warm/50 rounded-lg p-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Barter Item / Service *" htmlFor="cc-baitem">
                  <SuggestInput id="cc-baitem" value={form.barter_item} onChange={v => setField('barter_item', v)} items={BARTER_ITEM_SUGGESTIONS} placeholder="e.g. 2-night resort stay" />
                </Field>
                <Field label="Barter Value (₹)" htmlFor="cc-bavalue">
                  <input id="cc-bavalue" type="number" min={0} inputMode="numeric" value={form.barter_value} onChange={e => setField('barter_value', e.target.value)} className={inputClass} placeholder="Retail value, e.g. 12000" />
                </Field>
                <Field label="Barter Status" htmlFor="cc-bastatus">
                  <Select inputId="cc-bastatus" value={form.barter_status} onChange={v => setField('barter_status', v)} options={opts([...BARTER_STATUSES])} />
                </Field>
                {form.barter_status === 'Received' && (
                  <Field label="Received / Used On" htmlFor="cc-bareceived">
                    <DatePicker id="cc-bareceived" value={form.barter_received_date} onChange={v => setField('barter_received_date', v)} placeholder="Select date" />
                  </Field>
                )}
              </div>
              <p className="text-xs text-dark-muted">
                Barter value is tracked separately and never counted as cash income.
                {form.deal_type === 'Barter' ? ' No cash fee or payment is recorded for a pure barter deal.' : ''}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-background-warm">
            {form.deal_type !== 'Barter' && (
              <Field label="Collaboration Fee (₹)" htmlFor="cc-fee">
                <input id="cc-fee" type="number" min={0} inputMode="numeric" value={form.collaboration_fee} onChange={e => setField('collaboration_fee', e.target.value)} className={inputClass} placeholder="0" />
              </Field>
            )}
            <Field label="Ad Rights" htmlFor="cc-adrights">
              <Select inputId="cc-adrights" value={form.ad_rights} onChange={v => setField('ad_rights', v)} options={opts(AD_RIGHTS_OPTIONS)} />
            </Field>
            <Field label="Exclusivity Period" htmlFor="cc-excl">
              <input id="cc-excl" value={form.exclusivity_period} onChange={e => setField('exclusivity_period', e.target.value)} className={inputClass} placeholder="e.g. 30 days, no competing brands" />
            </Field>
          </div>

          {form.ad_rights === 'Yes' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-background-warm/50 rounded-lg p-3">
              <Field label="Ad Rights Type" htmlFor="cc-adtype">
                <Select inputId="cc-adtype" value={form.ad_rights_type} onChange={v => setField('ad_rights_type', v)} options={opts(AD_RIGHTS_TYPES)} placeholder="Select..." />
              </Field>
              <Field label="Ad Rights Duration" htmlFor="cc-adduration">
                <Select inputId="cc-adduration" value={form.ad_rights_duration} onChange={v => setField('ad_rights_duration', v)} options={opts(AD_RIGHTS_DURATIONS)} placeholder="Select..." />
              </Field>
              {form.deal_type !== 'Barter' && (
                <Field label="Ad Rights Fee (₹)" htmlFor="cc-adfee">
                  <input id="cc-adfee" type="number" min={0} inputMode="numeric" value={form.ad_rights_fee} onChange={e => setField('ad_rights_fee', e.target.value)} className={inputClass} placeholder="0" />
                </Field>
              )}
              <Field label="Usage Start Date" htmlFor="cc-adstart">
                <DatePicker id="cc-adstart" value={form.usage_start_date} onChange={v => setField('usage_start_date', v)} placeholder="Select date" />
              </Field>
              <Field label="Usage Status" htmlFor="cc-adstatus">
                <Select inputId="cc-adstatus" value={form.usage_status} onChange={v => setField('usage_status', v)} options={opts(USAGE_STATUSES)} />
              </Field>
              <Field label="Renewal Fee (₹)" htmlFor="cc-renewal">
                <input id="cc-renewal" type="number" min={0} inputMode="numeric" value={form.renewal_fee} onChange={e => setField('renewal_fee', e.target.value)} className={inputClass} placeholder="0" />
              </Field>
            </div>
          )}

          {form.deal_type !== 'Barter' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-background-warm">
            <Field label="Advance Received (₹)" htmlFor="cc-advance">
              <input id="cc-advance" type="number" min={0} inputMode="numeric" value={form.advance_received} onChange={e => setField('advance_received', e.target.value)} className={inputClass} placeholder="0" />
            </Field>
            <Field label="Other Payments (₹)" htmlFor="cc-other">
              <input id="cc-other" type="number" min={0} inputMode="numeric" value={form.other_payments_received} onChange={e => setField('other_payments_received', e.target.value)} className={inputClass} placeholder="0" />
            </Field>
            <Field label="Payment Due Date" htmlFor="cc-due">
              <DatePicker id="cc-due" value={form.payment_due_date} onChange={v => setField('payment_due_date', v)} placeholder="Select date" />
            </Field>
            <Field label="Payment Date" htmlFor="cc-paid">
              <DatePicker id="cc-paid" value={form.payment_date} onChange={v => setField('payment_date', v)} placeholder="Select date" />
            </Field>
          </div>
          )}

          <div className="pt-3 border-t border-background-warm">
            <Field label="Ad Spend (₹)" htmlFor="cc-adspend">
              <input id="cc-adspend" type="number" min={0} inputMode="numeric" value={form.ad_spend} onChange={e => setField('ad_spend', e.target.value)} className={inputClass} placeholder="0" />
            </Field>
            <p className="text-xs text-dark-muted mt-1">Your own money spent boosting this post on Instagram / Meta. It doesn't change what the brand owes.</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {form.deal_type !== 'Barter' && (
              <>
                <Kpi label="Total deal value" value={formatPrice(preview.deal)} />
                <Kpi label="Total received" value={formatPrice(preview.received)} />
                <Kpi label="Balance due" value={formatPrice(preview.balance)} />
              </>
            )}
            {preview.spend > 0 && <Kpi label="Net after ads" value={formatPrice(preview.net)} />}
            {form.deal_type !== 'Paid' && <Kpi label="Barter value" value={formatPrice(preview.barter)} />}
            <div className="bg-background-warm rounded-md px-3 py-1.5 flex items-center gap-2">
              <Badge className={PAYMENT_BADGE[preview.status]}>{preview.status}</Badge>
              <span className="text-xs text-dark-muted">{form.deal_type === 'Barter' ? 'Barter status' : 'Payment status'}</span>
            </div>
          </div>

          <Field label="Remarks" htmlFor="cc-remarks">
            <textarea id="cc-remarks" rows={2} value={form.remarks} onChange={e => setField('remarks', e.target.value)} className={inputClass} placeholder="Agreed usage scope, platforms, restrictions, follow-ups..." />
          </Field>
        </div>
      </Modal>

      {/* ---- Brand form ---- */}
      <Modal
        isOpen={brandOpen}
        onClose={() => setBrandOpen(false)}
        title={brandEditingId ? 'Edit Brand' : 'Add Brand'}
        size="md"
        mobileFullScreen
        compactHeader
        footer={
          <div className="flex justify-end gap-2 max-sm:[&>button]:flex-1">
            <Button variant="ghost" size="sm" onClick={() => setBrandOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={() => { void handleSaveBrand(); }} loading={brandSaving}>Save</Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Brand Name *" htmlFor="cb-name">
            <input id="cb-name" value={brandForm.brand_name} onChange={e => setBrandForm(p => ({ ...p, brand_name: e.target.value }))} className={inputClass} />
          </Field>
          <Field label="Contact Person" htmlFor="cb-contact">
            <input id="cb-contact" value={brandForm.contact_person} onChange={e => setBrandForm(p => ({ ...p, contact_person: e.target.value }))} className={inputClass} />
          </Field>
          <Field label="Phone" htmlFor="cb-phone">
            <input id="cb-phone" type="tel" value={brandForm.phone} onChange={e => setBrandForm(p => ({ ...p, phone: e.target.value }))} className={inputClass} />
          </Field>
          <Field label="Email" htmlFor="cb-email">
            <input id="cb-email" type="email" value={brandForm.email} onChange={e => setBrandForm(p => ({ ...p, email: e.target.value }))} className={inputClass} />
          </Field>
          <Field label="Instagram Handle" htmlFor="cb-ig" className="sm:col-span-2">
            <input id="cb-ig" value={brandForm.instagram_handle} onChange={e => setBrandForm(p => ({ ...p, instagram_handle: e.target.value }))} className={inputClass} placeholder="@brand" />
          </Field>
          <Field label="Notes" htmlFor="cb-notes" className="sm:col-span-2">
            <textarea id="cb-notes" rows={2} value={brandForm.notes} onChange={e => setBrandForm(p => ({ ...p, notes: e.target.value }))} className={inputClass} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
