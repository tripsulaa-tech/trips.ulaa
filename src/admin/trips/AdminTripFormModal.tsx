import SearchInput from '../../components/ui/SearchInput';
import { useState } from 'react';
import {
  Plus,
  CaretUp,
  CaretDown,
  Trash as Trash2,
  MapPin,
  IdentificationCard,
  Tag,
  ChartLineUp,
  Images,
  Path,
  Backpack,
  Bed,
  UserCircle,
  Image as ImageIcon,
  FileText,
  Question,
  ShieldCheck,
  RocketLaunch,
  PencilSimple,
} from '@phosphor-icons/react';
import Button from '../../components/ui/Button';
import Select from '../../components/ui/Select';
import Modal from '../../components/ui/Modal';
import Tabs, { TabPanel } from '../../components/ui/Tabs';
import ImageUploadField from '../../components/ui/ImageUploadField';
import MultiImageUploadField from '../../components/ui/MultiImageUploadField';
import { useReorder, moveItem } from '../../components/ui/reorderUtils';
import { ReorderGrip, ReorderArrows } from '../../components/ui/Reorder';
import CoverImageCropEditor from '../../components/ui/CoverImageCropEditor';
import TagListEditor from '../../components/ui/TagListEditor';
import ItineraryEditor from '../../components/ui/ItineraryEditor';
import FAQEditor from '../../components/ui/FAQEditor';
import CancellationPolicyEditor from '../../components/ui/CancellationPolicyEditor';
import TermsEditor from '../../components/ui/TermsEditor';
import DatePicker from '../../components/ui/DatePicker';
import InlineEditText from '../../components/ui/InlineEditText';
import TripHighlightIconPicker from '../../components/ui/TripHighlightIconPicker';
import MeetingPointMapPicker from '../../components/ui/MeetingPointMapPicker';
import { COVER_IMAGE_TARGET_SIZE_BYTES } from '../../services/api';
import type { UpcomingTrip, TripLeader } from '../../types/types-index';
import { slugify, isOneDayTrip, ONE_DAY_STAY_TEXT } from '../../utils/utils-index';
import { safeHref } from '../../utils/safeUrl';
import type { TripRevenue } from './useTripFinanceData';
import { computeDuration, type TripForm } from './tripFormTypes';
import { inputClass } from './useTripFormModal';
import TripFinanceEditor from './TripFinanceEditor';
import TripPackagesEditor from './TripPackagesEditor';
import { STORAGE_BUCKET } from '../../constants/storage';
import { addBtn, cardIconAction } from '../../components/ui/cardControls';

interface AdminTripFormModalProps {
  modalOpen: boolean;
  closeModal: () => void;
  editingTrip: UpcomingTrip | null;
  /** All trips — lets Edit mode switch to another trip without closing. */
  trips: UpcomingTrip[];
  onSwitchTrip: (trip: UpcomingTrip) => void;
  form: TripForm;
  setForm: React.Dispatch<React.SetStateAction<TripForm>>;
  modalSearch: string;
  setModalSearch: (value: string) => void;
  modalSearchNoMatch: boolean;
  /** Enter in the search box: jump to the next match for the current search. */
  onModalSearchEnter: () => void;
  modalBodyRef: React.RefObject<HTMLDivElement | null>;
  saving: boolean;
  handleSave: () => void;
  // Edit only: change the trip's public link to match a renamed title.
  updateLink: boolean;
  setUpdateLink: (value: boolean) => void;
  commitGroupBulletDraft: (gi: number, el: HTMLTextAreaElement) => void;
  // Real revenue for editingTrip, summed from actual bookings' total_amount
  // — see useTripFinanceData. Null while that fetch is still loading, and
  // for a brand-new trip that hasn't been saved yet (no id to look
  // enquiries up by); the Profit Summary below falls back to the old
  // seats_booked x price estimate in either case.
  actualRevenue?: TripRevenue | null;
  // The Trip Leaders directory (Admin → Trip Leaders) — see
  // AdminTripLeaders.tsx — offered as an "assign from directory" picker on
  // the Trip Leader tab so the admin doesn't have to retype the same bio.
  tripLeaders: TripLeader[];
  // Jumps to Admin → Trip Leaders to edit the given leader (or add a new one)
  // and brings the admin back to this modal, with everything typed so far
  // still in place, afterwards. See AdminTrips' openLeadersFromTrip.
  onManageLeader: (target: { leaderId?: string; create?: boolean }) => void;
}

/** The Add/Edit Trip modal — every field on the trip form, laid out across
 *  14 tabs (Basic Info, Pricing, Finances & Profit, Media, Itinerary,
 *  Inclusions, ...). Split
 *  out of the original single-file AdminTrips.tsx — see that component's
 *  own comment for the rest of the split. All form state lives in the
 *  parent's useTripFormModal hook; this component is deliberately just the
 *  view over `form`/`setForm`. */
// Responsive grids for groups of short fields (numbers, amounts, short text),
// so boxes don't stretch to half the modal for a value like "8000":
//   FIELD_GRID_4 (groups of 4): 2 per row on phones/tablets, 4 on desktop.
// Rows sit close together: keep labels to one line (use ShortLabel on phones).
const FIELD_GRID_BASE =
  'md:col-span-2 grid gap-x-3 sm:gap-x-4 gap-y-3 items-start';
const FIELD_GRID_4 = `${FIELD_GRID_BASE} grid-cols-2 md:grid-cols-4`;
// Same as FIELD_GRID_4 but without md:col-span-2, for use inside a nested box.
const FIELD_GRID_4_NESTED = FIELD_GRID_4.replace('md:col-span-2 ', '');

// Narrow so the tag text keeps its width, but still 44px tall to tap.

/** Label that shows a short word on phones and the full text from `sm` up. */
function ShortLabel({ full, short }: { full: string; short: string }) {
  return (
    <>
      <span className="sm:hidden">{short}</span>
      <span className="hidden sm:inline">{full}</span>
    </>
  );
}

export default function AdminTripFormModal({
  modalOpen, closeModal, editingTrip, trips, onSwitchTrip, form, setForm,
  modalSearch, setModalSearch, modalSearchNoMatch, onModalSearchEnter, modalBodyRef,
  saving, handleSave, updateLink, setUpdateLink, commitGroupBulletDraft, actualRevenue, tripLeaders, onManageLeader,
}: AdminTripFormModalProps) {
  const [mapPickerOpen, setMapPickerOpen] = useState(false);

  // Reordering for every card / row list in this form (drag the grip on desktop,
  // or use the arrows on touch). The saved order is the order visitors see.
  type ReorderableListKey = 'gallery_items' | 'highlight_cards' | 'included_groups' | 'card_feature_tags' | 'things_to_carry_items' | 'confidence_items';
  const reorderFormList = (key: ReorderableListKey, from: number, to: number) =>
    setForm(f => ({ ...f, [key]: moveItem(f[key] as unknown[], from, to) } as typeof f));
  const galleryDrag = useReorder((from, to) => reorderFormList('gallery_items', from, to));
  const highlightDrag = useReorder((from, to) => reorderFormList('highlight_cards', from, to));
  const groupDrag = useReorder((from, to) => reorderFormList('included_groups', from, to));
  const tagDrag = useReorder((from, to) => reorderFormList('card_feature_tags', from, to));
  const carryDrag = useReorder((from, to) => reorderFormList('things_to_carry_items', from, to));
  const confidenceDrag = useReorder((from, to) => reorderFormList('confidence_items', from, to));

  return (
    <>
      <Modal
        isOpen={modalOpen}
        onClose={closeModal}
        title={editingTrip ? 'Edit Trip' : 'Add Trip'}
        size="2xl"
        bodyRef={modalBodyRef}
        mobileFullScreen
        compactHeader
        headerContent={
          <div className="flex w-full flex-col sm:flex-row sm:justify-end gap-2">
          {editingTrip && trips.length > 1 && (
            <Select
              inputId="trip-switcher"
              size="sm"
              className="w-full sm:w-56"
              value={editingTrip.id}
              onChange={id => { const t = trips.find(x => x.id === id); if (t) onSwitchTrip(t); }}
              options={trips.map(t => ({ value: t.id, label: t.title }))}
            />
          )}
          <SearchInput
            value={modalSearch}
            onChange={e => setModalSearch(e.target.value)}
            onClear={() => setModalSearch('')}
            placeholder="Search fields..."
            aria-label="Search fields"
            id="trip-field-search"
            flat
            className="w-full sm:max-w-xs"
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onModalSearchEnter();
              }
            }}
          />
          </div>
        }
        footer={
          <div className="flex gap-3">
            <Button variant="outline" size="md" className="flex-1 max-sm:!px-4 max-sm:!py-2.5 max-sm:!text-sm max-sm:!min-h-[44px]" onClick={closeModal}>Cancel</Button>
            <Button variant="primary" size="md" className="flex-1 max-sm:!px-4 max-sm:!py-2.5 max-sm:!text-sm max-sm:!min-h-[44px]" onClick={handleSave} loading={saving}>
              {editingTrip ? 'Save Changes' : 'Create Trip'}
            </Button>
          </div>
        }
      >
        {modalSearchNoMatch && (
          <p role="status" className="text-xs text-danger-fg -mt-2 mb-3">No matching field found for "{modalSearch}".</p>
        )}
        <div>
          <Tabs key={editingTrip?.id ?? 'new'} scrollContainerRef={modalBodyRef}>
          <TabPanel label="Basic Info" icon={<IdentificationCard size={15} />}>
            <div className="md:col-span-2">
              <label htmlFor="trip-title" className="block text-sm font-medium text-dark mb-1">Trip Title *</label>
              <input id="trip-title" aria-describedby="trip-title-hint" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className={inputClass} placeholder="e.g. Spiti Valley Winter Expedition" />
              <p id="trip-title-hint" className="text-xs text-dark-muted mt-1">Shown on card and page.</p>
              {editingTrip && slugify(form.title) && slugify(form.title) !== editingTrip.slug && (
                <label className="mt-2 flex items-start gap-2.5 rounded-lg border border-background-warm bg-background px-3 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={updateLink}
                    onChange={e => setUpdateLink(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-primary"
                  />
                  <span className="text-xs text-dark leading-snug">
                    <span className="font-semibold">Also update the trip link to match the new title</span>
                    <span className="block text-dark-muted break-all">/trips/{editingTrip.slug} → /trips/{slugify(form.title)}</span>
                    <span className="block text-dark-muted">The old link keeps working and redirects to the new one.</span>
                  </span>
                </label>
              )}
            </div>
            <div className="md:col-span-2 grid grid-cols-2 gap-x-3 sm:gap-x-4 items-start">
              <div>
                <label htmlFor="trip-destination" className="block text-sm font-medium text-dark mb-1">Destination *</label>
                <input id="trip-destination" aria-describedby="trip-destination-hint" value={form.destination} onChange={e => setForm(f => ({ ...f, destination: e.target.value }))} className={inputClass} placeholder="e.g. Spiti, HP" />
                <p id="trip-destination-hint" className="text-xs text-dark-muted mt-1">Where the trip goes.</p>
              </div>
              <div>
                <label htmlFor="trip-duration" className="block text-sm font-medium text-dark mb-1">Duration *</label>
                <input
                  id="trip-duration"
                  value={form.duration}
                  readOnly
                  aria-describedby="trip-duration-hint"
                  className={`${inputClass} bg-background-warm/60 cursor-not-allowed`}
                  placeholder="Auto from dates"
                />
                <p id="trip-duration-hint" className="text-xs text-dark-muted mt-1">
                  From the dates.
                </p>
              </div>
            </div>
            <div className={FIELD_GRID_4}>
              <div>
                <label htmlFor="trip-start-date" className="block text-sm font-medium text-dark mb-1">Start Date *</label>
                <DatePicker
                  id="trip-start-date"
                  value={form.start_date}
                  onChange={start_date => setForm(f => ({ ...f, start_date, duration: computeDuration(start_date, f.end_date) || f.duration }))}
                />
              </div>
              <div>
                <label htmlFor="trip-end-date" className="block text-sm font-medium text-dark mb-1">End Date *</label>
                <DatePicker
                  id="trip-end-date"
                  value={form.end_date}
                  onChange={end_date => setForm(f => ({ ...f, end_date, duration: computeDuration(f.start_date, end_date) || f.duration }))}
                  min={form.start_date || undefined}
                />
              </div>
            </div>
            <div className="md:col-span-2">
              <label htmlFor="trip-description" className="block text-sm font-medium text-dark mb-1">Description *</label>
              <p id="trip-description-hint" className="text-xs text-dark-muted mb-1">Overview only.</p>
              <textarea id="trip-description" aria-describedby="trip-description-hint" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={3} className={`${inputClass} resize-none`} />
            </div>
          </TabPanel>
          <TabPanel label="Pricing & Availability" icon={<Tag size={15} />}>
            <div className={`${FIELD_GRID_BASE} grid-cols-3`}>
              <div>
                <label htmlFor="trip-total-seats" className="block text-sm font-medium text-dark mb-1">Total Seats</label>
                <input id="trip-total-seats" aria-describedby="trip-total-seats-hint" type="number" min={0} inputMode="numeric" value={form.total_seats} onChange={e => setForm(f => ({ ...f, total_seats: +e.target.value }))} className={inputClass} />
                <p id="trip-total-seats-hint" className="text-xs text-dark-muted mt-1">Maximum seats.</p>
              </div>
              <div>
                <label htmlFor="trip-seats-filled" className="block text-sm font-medium text-dark mb-1">Seats Filled</label>
                <input
                  id="trip-seats-filled"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  max={form.total_seats}
                  value={form.seats_booked}
                  onChange={e => setForm(f => ({ ...f, seats_booked: Math.max(0, Math.min(+e.target.value, f.total_seats)) }))}
                  aria-describedby="trip-seats-filled-hint"
                  className={inputClass}
                />
                <p id="trip-seats-filled-hint" className="text-xs text-dark-muted mt-1">
                  {Math.max(0, form.total_seats - form.seats_booked)} of {form.total_seats} left
                </p>
              </div>
              <div>
                <label htmlFor="trip-advance-amount" className="block text-sm font-medium text-dark mb-1"><ShortLabel full="Advance/Reservation Amount (₹)" short="Advance (₹)" /></label>
                <input
                  id="trip-advance-amount"
                  type="number"
                  min={0}
                  value={form.advance_amount}
                  onChange={e => setForm(f => ({ ...f, advance_amount: e.target.value === '' ? '' : +e.target.value }))}
                  aria-describedby="trip-advance-amount-hint"
                  className={inputClass}
                  placeholder="e.g. 8999"
                />
                <p id="trip-advance-amount-hint" className="text-xs text-dark-muted mt-1">Blank = seats left.</p>
              </div>
            </div>
            <div className={FIELD_GRID_4}>
              <div>
                <label htmlFor="trip-type" className="block text-sm font-medium text-dark mb-1">Trip Type</label>
                <Select
                  inputId="trip-type"
                  value={form.trip_type}
                  onChange={val => setForm(f => ({ ...f, trip_type: val as TripForm['trip_type'] }))}
                  options={[
                    { value: '', label: 'Not set' },
                    { value: 'domestic', label: 'Domestic' },
                    { value: 'international', label: 'International' },
                  ]}
                />
                <p id="trip-type-hint" className="text-xs text-dark-muted mt-1">Sets cancellation rules.</p>
              </div>
              <div>
                <label htmlFor="trip-price" className="block text-sm font-medium text-dark mb-1"><ShortLabel full="Regular Price per person (₹) *" short="Regular Price (₹) *" /></label>
                <input
                  id="trip-price" aria-describedby="trip-price-hint"
                  type="number"
                  value={form.price}
                  onChange={e => setForm(f => ({ ...f, price: e.target.value === '' ? '' : +e.target.value }))}
                  className={inputClass}
                  placeholder="e.g. 42999"
                />
                <p id="trip-price-hint" className="text-xs text-dark-muted mt-1">Price per person.</p>
              </div>
              <div>
                <label htmlFor="trip-strike-price" className="block text-sm font-medium text-dark mb-1"><ShortLabel full="Strikeout Price per person (₹)" short="Strikeout (₹)" /></label>
                <input
                  id="trip-strike-price" aria-describedby="trip-strike-price-hint"
                  type="number"
                  value={form.strike_through_price}
                  onChange={e => setForm(f => ({ ...f, strike_through_price: e.target.value === '' ? '' : +e.target.value }))}
                  className={inputClass}
                  placeholder="e.g. 49999"
                />
                <p id="trip-strike-price-hint" className="text-xs text-dark-muted mt-1">Shown crossed out.</p>
              </div>
              <div>
                <label htmlFor="trip-early-bird-price" className="block text-sm font-medium text-dark mb-1"><ShortLabel full="Early-Bird Price per person (₹)" short="Early-Bird (₹)" /></label>
                <input
                  id="trip-early-bird-price" aria-describedby="trip-early-bird-price-hint"
                  type="number"
                  value={form.early_bird_price}
                  onChange={e => setForm(f => ({ ...f, early_bird_price: e.target.value === '' ? '' : +e.target.value }))}
                  className={inputClass}
                  placeholder="e.g. 39999"
                />
                <p id="trip-early-bird-price-hint" className="text-xs text-dark-muted mt-1">{form.early_bird_seats !== '' && form.early_bird_seats > 0 ? 'While seats last.' : 'Until the deadline.'}</p>
              </div>
              <div>
                <label htmlFor="trip-early-bird-seats" className="block text-sm font-medium text-dark mb-1"><ShortLabel full="Early-Bird Seats (first N paid)" short="Early-Bird Seats" /></label>
                <input
                  id="trip-early-bird-seats"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  value={form.early_bird_seats}
                  onChange={e => setForm(f => ({ ...f, early_bird_seats: e.target.value === '' ? '' : +e.target.value }))}
                  className={inputClass}
                  placeholder="e.g. 5"
                  aria-describedby="trip-early-bird-seats-hint"
                />
                <p id="trip-early-bird-seats-hint" className="text-xs text-dark-muted mt-1">
                  Blank = use deadline.
                </p>
              </div>
              <div>
                <label htmlFor="trip-early-bird-deadline" className="block text-sm font-medium text-dark mb-1">
                  <ShortLabel full="Early-Bird Deadline" short="Early-Bird Till" />
                </label>
                <DatePicker
                  id="trip-early-bird-deadline"
                  value={form.early_bird_deadline}
                  onChange={early_bird_deadline => setForm(f => ({ ...f, early_bird_deadline }))}
                />
                <p id="trip-early-bird-deadline-hint" className="text-xs text-dark-muted mt-1">{form.early_bird_seats !== '' && form.early_bird_seats > 0 ? 'Not used: seats decide.' : 'Early price till then.'}</p>
              </div>
              {form.trip_type === 'domestic' && (
                <div>
                  <label htmlFor="trip-travel-mode" className="block text-sm font-medium text-dark mb-1">Travel Mode</label>
                  <Select
                    inputId="trip-travel-mode"
                    value={form.travel_mode ?? ''}
                    onChange={val => setForm(f => ({ ...f, travel_mode: val as 'train' | 'bus' | '' }))}
                    options={[
                      { value: '', label: 'Bus / Van (default)' },
                      { value: 'train', label: 'Train' },
                      { value: 'bus', label: 'Bus / Van' },
                    ]}
                  />
                  <p id="trip-travel-mode-hint" className="text-xs text-dark-muted mt-1">Shown on the countdown.</p>
                </div>
              )}
            </div>
            <div className="md:col-span-2 bg-primary/5 border border-primary/20 rounded-md p-3 space-y-2">
              <p className="text-sm font-semibold text-dark">Special Offer</p>
              <div className={FIELD_GRID_4_NESTED}>
                <div>
                  <label htmlFor="trip-special-offer-name" className="block text-sm font-medium text-dark mb-1">Offer Name</label>
                  <input
                    id="trip-special-offer-name" aria-describedby="trip-special-offer-name-hint"
                    value={form.special_offer_name}
                    onChange={e => setForm(f => ({ ...f, special_offer_name: e.target.value }))}
                    className={inputClass}
                    placeholder="e.g. Diwali Dhamaka"
                  />
                  <p id="trip-special-offer-name-hint" className="text-xs text-dark-muted mt-1">Shown on the card.</p>
                </div>
                <div>
                  <label htmlFor="trip-special-offer-price" className="block text-sm font-medium text-dark mb-1"><ShortLabel full="Offer Price per person (₹)" short="Offer Price (₹)" /></label>
                  <input
                    id="trip-special-offer-price" aria-describedby="trip-special-offer-price-hint"
                    type="number"
                    value={form.special_offer_price}
                    onChange={e => setForm(f => ({ ...f, special_offer_price: e.target.value === '' ? '' : +e.target.value }))}
                    className={inputClass}
                    placeholder="e.g. 34999"
                  />
                  <p id="trip-special-offer-price-hint" className="text-xs text-dark-muted mt-1">Price during offer.</p>
                </div>
                <div>
                  <label htmlFor="trip-special-offer-date" className="block text-sm font-medium text-dark mb-1"><ShortLabel full="Offer Start Date" short="Starts" /></label>
                  <DatePicker
                    id="trip-special-offer-date"
                    value={form.special_offer_date}
                    onChange={special_offer_date => setForm(f => ({
                      ...f,
                      special_offer_date,
                      // Keep a set End Date from silently sitting before the
                      // new Start Date — nudge it forward instead of leaving
                      // an invalid range for the admin to notice at save time.
                      special_offer_end_date: f.special_offer_end_date && f.special_offer_end_date < special_offer_date
                        ? special_offer_date
                        : f.special_offer_end_date,
                    }))}
                  />
                </div>
                <div>
                  <label htmlFor="trip-special-offer-end-date" className="block text-sm font-medium text-dark mb-1"><ShortLabel full="Offer End Date" short="Ends" /></label>
                  <DatePicker
                    id="trip-special-offer-end-date"
                    value={form.special_offer_end_date}
                    onChange={special_offer_end_date => setForm(f => ({ ...f, special_offer_end_date }))}
                    min={form.special_offer_date || undefined}
                    placeholder="Same as start"
                  />
                  <p id="trip-special-offer-end-date-hint" className="text-xs text-dark-muted mt-1">Blank = same day.</p>
                </div>
              </div>
            </div>
            <div className="md:col-span-2 space-y-2">
              <p className="text-sm font-semibold text-dark">Trip Card Feature Tags</p>
              {form.card_feature_tags.length < 4 && (
                <button
                  type="button"
                  onClick={() => setForm(f => ({ ...f, card_feature_tags: [{ icon: '', label: '' }, ...f.card_feature_tags] }))}
                  className={`${addBtn} focus-visible:ring-2 focus-visible:ring-primary`}
                >
                  <Plus size={13} aria-hidden="true" /> Add Tag
                </button>
              )}
              {form.card_feature_tags.map((tag, i) => (
                <div key={i} {...tagDrag.itemProps(i)} className={`flex items-center gap-2 rounded-lg border border-transparent transition-all ${tagDrag.itemClass(i)}`}>
                  <ReorderGrip drag={tagDrag} index={i} count={form.card_feature_tags.length} />
                  <div className="shrink-0">
                    <label htmlFor={`trip-card-tag-icon-${i}`} className="sr-only">Icon for tag {i + 1}</label>
                    <TripHighlightIconPicker
                      compact
                      id={`trip-card-tag-icon-${i}`}
                      value={tag.icon}
                      hintText={tag.label}
                      onChange={key => setForm(f => ({ ...f, card_feature_tags: f.card_feature_tags.map((t, idx) => idx === i ? { ...t, icon: key } : t) }))}
                    />
                  </div>
                  <label htmlFor={`trip-card-tag-label-${i}`} className="sr-only">Tag {i + 1} label</label>
                  <input id={`trip-card-tag-label-${i}`} value={tag.label} onChange={e => setForm(f => ({ ...f, card_feature_tags: f.card_feature_tags.map((t, idx) => idx === i ? { ...t, label: e.target.value } : t) }))} className={`${inputClass} flex-1`} placeholder="e.g. Girls-Only" />
                  {/* Move and delete sit together, right beside the tag. */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    {form.card_feature_tags.length > 1 && (
                      <>
                        <button type="button" onClick={() => tagDrag.move(i, i - 1)} disabled={i === 0} aria-label={`Move tag ${i + 1} up`} className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`}><CaretUp size={16} aria-hidden="true" /></button>
                        <button type="button" onClick={() => tagDrag.move(i, i + 1)} disabled={i === form.card_feature_tags.length - 1} aria-label={`Move tag ${i + 1} down`} className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`}><CaretDown size={16} aria-hidden="true" /></button>
                      </>
                    )}
                    <button type="button" onClick={() => setForm(f => ({ ...f, card_feature_tags: f.card_feature_tags.filter((_, idx) => idx !== i) }))} aria-label={`Delete tag ${i + 1}`} className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`}><Trash2 size={16} aria-hidden="true" /></button>
                  </div>
                </div>
              ))}
              <p className="text-xs text-dark-muted">Up to 4 tags.</p>
              <label className="flex items-center gap-2 min-h-[44px] sm:min-h-[36px] text-sm text-dark">
                <input type="checkbox" checked={!!form.filling_fast} onChange={e => setForm(f => ({ ...f, filling_fast: e.target.checked }))} />
                Show "Filling fast" badge
              </label>
            </div>
            <TripPackagesEditor
              value={form.trip_options}
              regularPrice={Number(form.price) || 0}
              earlyBirdPrice={form.early_bird_price ? Number(form.early_bird_price) : null}
              earlyBirdOpen={(form.early_bird_seats !== '' && form.early_bird_seats > 0) || (!!form.early_bird_deadline && form.early_bird_deadline >= new Date().toISOString().slice(0, 10))}
              earlyBirdSeatLimited={form.early_bird_seats !== '' && form.early_bird_seats > 0}
              onChange={trip_options => setForm(f => ({ ...f, trip_options }))}
            />
          </TabPanel>
          <TabPanel label="Finances & Profit" icon={<ChartLineUp size={15} />}>
            <TripFinanceEditor
              finance={form.trip_finance}
              onChange={trip_finance => setForm(f => ({ ...f, trip_finance }))}
              options={form.trip_options.options}
              revenue={actualRevenue ?? null}
              estimate={{ seats: form.seats_booked, price: Number(form.price) || 0 }}
            />
          </TabPanel>
          <TabPanel label="Media" icon={<Images size={15} />}>
            <div className="md:col-span-2 space-y-3">
              <ImageUploadField
                label="Cover Image"
                value={form.cover_image}
                // A new/replaced image invalidates any saved position — the
                // old focal point/zoom was framed for a different photo —
                // so it resets to null (falls back to centered, no zoom)
                // rather than silently misapplying to the new one.
                onChange={url => setForm(f => ({ ...f, cover_image: url, cover_image_crop: null }))}
                bucket={STORAGE_BUCKET}
                pathPrefix="trip-covers"
                fileNamePrefix={editingTrip ? editingTrip.slug : (slugify(form.title) || undefined)}
                maxSizeBytes={COVER_IMAGE_TARGET_SIZE_BYTES}
                hint="Landscape, min 1600×1200px."
                allowUrl
              />
              {form.cover_image && (
                <CoverImageCropEditor
                  imageUrl={form.cover_image}
                  value={form.cover_image_crop}
                  onChange={cover_image_crop => setForm(f => ({ ...f, cover_image_crop }))}
                />
              )}
              <ImageUploadField
                label="Hero Banner Image (Mobile)"
                value={form.hero_mobile_image}
                onChange={url => setForm(f => ({ ...f, hero_mobile_image: url }))}
                bucket={STORAGE_BUCKET}
                pathPrefix="trip-covers/hero-mobile"
                fileNamePrefix={editingTrip ? editingTrip.slug : (slugify(form.title) || undefined)}
                maxSizeBytes={COVER_IMAGE_TARGET_SIZE_BYTES}
                hint="Portrait, min 1080×1920px."
                allowUrl
              />
            </div>

            {/* Places You'll Post — gallery with captions */}
            <div className="md:col-span-2 space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-semibold text-dark">Places You'll Definitely Post</label>
                <button type="button" onClick={() => setForm(f => ({ ...f, gallery_items: [{ photo: '', description: '' }, ...f.gallery_items] }))} className={`${addBtn} focus-visible:ring-2 focus-visible:ring-primary`}><Plus size={13} aria-hidden="true" /> Add Item</button>
              </div>
              <div>
                <label htmlFor="trip-gallery-description" className="block text-sm font-medium text-dark mb-1">Section Description</label>
                <textarea
                  id="trip-gallery-description" aria-describedby="trip-gallery-description-hint"
                  value={form.gallery_description}
                  onChange={e => setForm(f => ({ ...f, gallery_description: e.target.value }))}
                  rows={2}
                  className={`${inputClass} resize-none`}
                  placeholder="Short intro paragraph shown below the &quot;Places You'll Definitely Post&quot; heading..."
                />
                <p id="trip-gallery-description-hint" className="text-xs text-dark-muted mt-1">Shown under the heading.</p>
              </div>
              <p className="text-xs text-dark-muted">Photos: 4:3, e.g. 1200×900px.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {form.gallery_items.map((item, i) => (
                  <div key={i} {...galleryDrag.itemProps(i)} className={`border border-background-warm rounded-lg p-3 space-y-2 transition-all ${galleryDrag.itemClass(i)}`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="flex items-center gap-1 text-xs font-semibold text-dark-muted uppercase tracking-wide">
                        <ReorderGrip drag={galleryDrag} index={i} count={form.gallery_items.length} className="-ml-1" />
                        Photo {i + 1}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <ReorderArrows drag={galleryDrag} index={i} count={form.gallery_items.length} />
                        <button type="button" onClick={() => setForm(f => ({ ...f, gallery_items: f.gallery_items.filter((_, idx) => idx !== i) }))} aria-label={`Remove Photo ${i + 1}`} className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`}><Trash2 size={16} aria-hidden="true" /></button>
                      </div>
                    </div>
                    <ImageUploadField
                      label=""
                      value={item.photo}
                      onChange={url => setForm(f => ({ ...f, gallery_items: f.gallery_items.map((it, idx) => idx === i ? { ...it, photo: url } : it) }))}
                      bucket={STORAGE_BUCKET}
                      pathPrefix={`trips/${editingTrip ? editingTrip.slug : (slugify(form.title) || 'new-trip')}/gallery`}
                      aspectRatio="2/1"
                      allowUrl
                    />
                    <div>
                      <label htmlFor={`trip-gallery-caption-${i}`} className="sr-only">Caption / Place Name</label>
                      <input id={`trip-gallery-caption-${i}`} value={item.description} onChange={e => setForm(f => ({ ...f, gallery_items: f.gallery_items.map((it, idx) => idx === i ? { ...it, description: e.target.value } : it) }))} className={inputClass} placeholder="Caption / place name" />
                    </div>
                  </div>
                ))}
              </div>
              {form.gallery_items.length === 0 && <p className="text-xs text-dark-muted">No gallery items yet.</p>}
            </div>

            {/* Fashion Aesthetics */}
            <div className="md:col-span-2">
              <MultiImageUploadField
                label="Fashion Aesthetics (outfit inspiration photos)"
                value={form.fashion_photos}
                onChange={urls => setForm(f => ({ ...f, fashion_photos: urls }))}
                bucket={STORAGE_BUCKET}
                pathPrefix={`trips/${editingTrip ? editingTrip.slug : (slugify(form.title) || 'new-trip')}/fashion`}
                hint="Min 800px."
                allowUrl
              >
                <label htmlFor="trip-fashion-description" className="block text-sm font-medium text-dark mb-1">Section Description</label>
                <textarea
                  id="trip-fashion-description" aria-describedby="trip-fashion-description-hint"
                  value={form.fashion_description}
                  onChange={e => setForm(f => ({ ...f, fashion_description: e.target.value }))}
                  rows={2}
                  className={`${inputClass} resize-none`}
                  placeholder="Short intro paragraph shown below the &quot;Fashion Aesthetics&quot; heading..."
                />
                      <p id="trip-fashion-description-hint" className="text-xs text-dark-muted mt-1">Shown under the heading.</p>
              </MultiImageUploadField>
            </div>
          </TabPanel>
          <TabPanel label="Overview & Itinerary" icon={<Path size={15} />}>
            {/* Rich Highlight Cards */}
            <div className="md:col-span-2 space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-semibold text-dark">Why You'll Love This Trip</label>
                <button
                  type="button"
                  onClick={() => setForm(f => ({ ...f, highlight_cards: [{ icon: '', heading: '', description: '' }, ...f.highlight_cards] }))}
                  className={`${addBtn} focus-visible:ring-2 focus-visible:ring-primary`}
                >
                  <Plus size={13} aria-hidden="true" /> Add Card
                </button>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {form.highlight_cards.map((card, i) => (
                  <div key={i} {...highlightDrag.itemProps(i)} className={`border border-background-warm rounded-lg p-4 space-y-2 transition-all ${highlightDrag.itemClass(i)}`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="flex items-center gap-1 text-xs font-semibold text-dark-muted uppercase tracking-wide">
                        <ReorderGrip drag={highlightDrag} index={i} count={form.highlight_cards.length} className="-ml-1" />
                        Card {i + 1}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <ReorderArrows drag={highlightDrag} index={i} count={form.highlight_cards.length} />
                      <button type="button" onClick={() => setForm(f => ({ ...f, highlight_cards: f.highlight_cards.filter((_, idx) => idx !== i) }))} aria-label={`Remove Card ${i + 1}`} className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`}><Trash2 size={16} aria-hidden="true" /></button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor={`trip-highlight-icon-${i}`} className="block text-xs font-medium text-dark mb-1">Icon</label>
                        <TripHighlightIconPicker
                          id={`trip-highlight-icon-${i}`}
                          value={card.icon}
                          hintText={card.heading}
                          onChange={key => setForm(f => ({ ...f, highlight_cards: f.highlight_cards.map((c, idx) => idx === i ? { ...c, icon: key } : c) }))}
                        />
                      </div>
                      <div>
                        <label htmlFor={`trip-highlight-heading-${i}`} className="block text-xs font-medium text-dark mb-1">Heading</label>
                        <input id={`trip-highlight-heading-${i}`} value={card.heading} onChange={e => setForm(f => ({ ...f, highlight_cards: f.highlight_cards.map((c, idx) => idx === i ? { ...c, heading: e.target.value } : c) }))} className={inputClass} placeholder="e.g. Dreamy Beaches" />
                      </div>
                    </div>
                    <div>
                      <label htmlFor={`trip-highlight-desc-${i}`} className="block text-xs font-medium text-dark mb-1">Description</label>
                      <textarea id={`trip-highlight-desc-${i}`} value={card.description} onChange={e => setForm(f => ({ ...f, highlight_cards: f.highlight_cards.map((c, idx) => idx === i ? { ...c, description: e.target.value } : c) }))} rows={2} className={`${inputClass} resize-none`} />
                    </div>
                  </div>
                ))}
              </div>
              {form.highlight_cards.length === 0 && (
                <p className="text-xs text-dark-muted">No highlight cards yet.</p>
              )}
            </div>

            <div className="md:col-span-2">
              <ItineraryEditor
                value={form.itinerary}
                onChange={days => setForm(f => ({ ...f, itinerary: days }))}
                tripSlug={editingTrip ? editingTrip.slug : (slugify(form.title) || 'new-trip')}
              />
            </div>
          </TabPanel>
          <TabPanel label="Inclusions & Prep" icon={<Backpack size={15} />}>
            {/* Grouped What's Included — heading + bulleted sub-items (e.g. "Premium Stay Experience") */}
            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-dark">What's Included</label>
                <button
                  type="button"
                  onClick={() => setForm(f => ({ ...f, included_groups: [{ icon: '', heading: '', bullets: [] }, ...f.included_groups] }))}
                  className={`${addBtn} focus-visible:ring-2 focus-visible:ring-primary`}
                >
                  <Plus size={13} aria-hidden="true" /> Add Group
                </button>
              </div>
              <p className="text-xs text-dark-muted mb-3">Groups replace the icons above.</p>
              <div className="space-y-3">
              {form.included_groups.map((group, gi) => (
                <div key={gi} {...groupDrag.itemProps(gi)} className={`border border-background-warm rounded-lg p-4 space-y-2 transition-all ${groupDrag.itemClass(gi)}`}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="flex items-center gap-1 text-xs font-semibold text-dark-muted uppercase tracking-wide">
                      <ReorderGrip drag={groupDrag} index={gi} count={form.included_groups.length} className="-ml-1" />
                      Group {gi + 1}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <ReorderArrows drag={groupDrag} index={gi} count={form.included_groups.length} />
                    <button type="button" onClick={() => setForm(f => ({ ...f, included_groups: f.included_groups.filter((_, idx) => idx !== gi) }))} aria-label={`Remove Group ${gi + 1}`} className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`}><Trash2 size={16} aria-hidden="true" /></button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor={`trip-included-icon-${gi}`} className="block text-xs font-medium text-dark mb-1">Icon</label>
                      <TripHighlightIconPicker
                        id={`trip-included-icon-${gi}`}
                        value={group.icon}
                        hintText={group.heading}
                        onChange={key => setForm(f => ({ ...f, included_groups: f.included_groups.map((g, idx) => idx === gi ? { ...g, icon: key } : g) }))}
                      />
                    </div>
                    <div>
                      <label htmlFor={`trip-included-heading-${gi}`} className="block text-xs font-medium text-dark mb-1">Heading</label>
                      <input id={`trip-included-heading-${gi}`} value={group.heading} onChange={e => setForm(f => ({ ...f, included_groups: f.included_groups.map((g, idx) => idx === gi ? { ...g, heading: e.target.value } : g) }))} className={inputClass} placeholder="e.g. Premium Stay Experience" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor={`trip-included-bullets-${gi}`} className="block text-xs font-medium text-dark mb-1">Bullet Points</label>
                    <textarea
                      id={`trip-included-bullets-${gi}`}
                      placeholder="Paste bullet points here - one per line or paragraph. Press Enter or click away to add."
                      aria-describedby={`trip-included-bullets-hint-${gi}`}
                      rows={2}
                      className={`${inputClass} resize-none`}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          commitGroupBulletDraft(gi, e.currentTarget);
                        }
                      }}
                      onBlur={e => commitGroupBulletDraft(gi, e.currentTarget)}
                      onPaste={e => {
                        const text = e.clipboardData.getData('text');
                        const lines = text.split(/\r?\n\s*\n|\r?\n/).map(l => l.trim()).filter(Boolean);
                        if (lines.length > 1) {
                          e.preventDefault();
                          setForm(f => ({ ...f, included_groups: f.included_groups.map((g, idx) => idx === gi ? { ...g, bullets: [...g.bullets, ...lines] } : g) }));
                          e.currentTarget.value = '';
                        }
                      }}
                    />
                    <p id={`trip-included-bullets-hint-${gi}`} className="text-2xs text-dark-muted mt-1">One bullet per line.</p>
                    {group.bullets.length > 0 && (
                      <ul className="space-y-2 mt-2">
                        {group.bullets.map((bullet, bi) => (
                          <li key={bi} className="flex items-center gap-2 bg-background-warm rounded-lg px-3 py-2">
                            <InlineEditText
                              value={bullet}
                              ariaLabel={`Edit bullet ${bi + 1} of Group ${gi + 1}`}
                              onSave={text => setForm(f => ({ ...f, included_groups: f.included_groups.map((g, idx) => idx === gi ? { ...g, bullets: g.bullets.map((b, i) => i === bi ? text : b) } : g) }))}
                            />
                            <button
                              type="button"
                              onClick={() => setForm(f => ({ ...f, included_groups: f.included_groups.map((g, idx) => idx === gi ? { ...g, bullets: g.bullets.filter((_, i) => i !== bi) } : g) }))}
                              className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`}
                              aria-label={`Remove bullet: ${bullet}`}
                              title="Remove"
                            >
                              <Trash2 size={16} aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              ))}
              {form.included_groups.length === 0 && <p className="text-xs text-dark-muted">No groups yet.</p>}
              </div>
            </div>

            <div className="md:col-span-2">
              <TagListEditor
                label="What's Not Included"
                value={form.not_included}
                onChange={items => setForm(f => ({ ...f, not_included: items }))}
                placeholder="e.g. Flights"
                helperText="Items not covered by the trip price."
              />
            </div>
            <div className="md:col-span-2 space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-semibold text-dark">Things to Carry</label>
                <button type="button" onClick={() => setForm(f => ({ ...f, things_to_carry_items: [{ icon: '', description: '' }, ...f.things_to_carry_items] }))} className={`${addBtn} focus-visible:ring-2 focus-visible:ring-primary`}><Plus size={13} aria-hidden="true" /> Add Item</button>
              </div>
              {form.things_to_carry_items.map((item, i) => (
                <div key={i} {...carryDrag.itemProps(i)} className={`flex items-center gap-2 rounded-lg border border-transparent transition-all ${carryDrag.itemClass(i)}`}>
                  <ReorderGrip drag={carryDrag} index={i} count={form.things_to_carry_items.length} />
                  <div className="shrink-0">
                    <label htmlFor={`trip-carry-icon-${i}`} className="sr-only">Icon for item {i + 1}</label>
                    <TripHighlightIconPicker
                      compact
                      id={`trip-carry-icon-${i}`}
                      value={item.icon}
                      hintText={item.description}
                      onChange={key => setForm(f => ({ ...f, things_to_carry_items: f.things_to_carry_items.map((it, idx) => idx === i ? { ...it, icon: key } : it) }))}
                    />
                  </div>
                  <label htmlFor={`trip-carry-desc-${i}`} className="sr-only">Item {i + 1} description</label>
                  <input id={`trip-carry-desc-${i}`} value={item.description} onChange={e => setForm(f => ({ ...f, things_to_carry_items: f.things_to_carry_items.map((it, idx) => idx === i ? { ...it, description: e.target.value } : it) }))} className={`${inputClass} flex-1`} placeholder="e.g. Warm jacket" />
                  <ReorderArrows vertical drag={carryDrag} index={i} count={form.things_to_carry_items.length} />
                  <button type="button" onClick={() => setForm(f => ({ ...f, things_to_carry_items: f.things_to_carry_items.filter((_, idx) => idx !== i) }))} aria-label={`Remove item ${i + 1}`} className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`}><Trash2 size={16} aria-hidden="true" /></button>
                </div>
              ))}
              {form.things_to_carry_items.length === 0 && <p className="text-xs text-dark-muted">No items yet.</p>}
            </div>

            {/* Travel with Confidence */}
            <div className="md:col-span-2 space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-semibold text-dark">Travel with Confidence</label>
                <button type="button" onClick={() => setForm(f => ({ ...f, confidence_items: [{ icon: '', description: '' }, ...f.confidence_items] }))} className={`${addBtn} focus-visible:ring-2 focus-visible:ring-primary`}><Plus size={13} aria-hidden="true" /> Add Item</button>
              </div>
              <div>
                <label htmlFor="trip-confidence-description" className="block text-sm font-medium text-dark mb-1">Section Description</label>
                <textarea
                  id="trip-confidence-description"
                  value={form.confidence_description}
                  onChange={e => setForm(f => ({ ...f, confidence_description: e.target.value }))}
                  rows={3}
                  className={`${inputClass} resize-none`}
                  placeholder="Short intro paragraph shown below the &quot;Travel with Confidence&quot; heading..."
                />
                        <p id="trip-confidence-description-hint" className="text-xs text-dark-muted mt-1">Shown under the heading.</p>
              </div>
              {form.confidence_items.map((item, i) => (
                <div key={i} {...confidenceDrag.itemProps(i)} className={`flex items-center gap-2 rounded-lg border border-transparent transition-all ${confidenceDrag.itemClass(i)}`}>
                  <ReorderGrip drag={confidenceDrag} index={i} count={form.confidence_items.length} />
                  <div className="shrink-0">
                    <label htmlFor={`trip-confidence-icon-${i}`} className="sr-only">Icon for item {i + 1}</label>
                    <TripHighlightIconPicker
                      compact
                      id={`trip-confidence-icon-${i}`}
                      value={item.icon}
                      hintText={item.description}
                      onChange={key => setForm(f => ({ ...f, confidence_items: f.confidence_items.map((it, idx) => idx === i ? { ...it, icon: key } : it) }))}
                    />
                  </div>
                  <label htmlFor={`trip-confidence-desc-${i}`} className="sr-only">Item {i + 1} description</label>
                  <input id={`trip-confidence-desc-${i}`} value={item.description} onChange={e => setForm(f => ({ ...f, confidence_items: f.confidence_items.map((it, idx) => idx === i ? { ...it, description: e.target.value } : it) }))} className={`${inputClass} flex-1`} placeholder="e.g. 24/7 on-ground support" />
                  <ReorderArrows vertical drag={confidenceDrag} index={i} count={form.confidence_items.length} />
                  <button type="button" onClick={() => setForm(f => ({ ...f, confidence_items: f.confidence_items.filter((_, idx) => idx !== i) }))} aria-label={`Remove item ${i + 1}`} className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`}><Trash2 size={16} aria-hidden="true" /></button>
                </div>
              ))}
              {form.confidence_items.length === 0 && <p className="text-xs text-dark-muted">No confidence items yet.</p>}
            </div>
          </TabPanel>
          <TabPanel label="Accommodation" icon={<Bed size={15} />}>
            <div className="md:col-span-2">
              <label htmlFor="trip-accommodation-description" className="block text-sm font-medium text-dark mb-1">Section Description</label>
              <textarea
                id="trip-accommodation-description"
                value={form.accommodation_description}
                onChange={e => setForm(f => ({ ...f, accommodation_description: e.target.value }))}
                rows={4}
                className={`${inputClass} resize-none`}
                placeholder={isOneDayTrip(form) ? ONE_DAY_STAY_TEXT : 'Describe the accommodation experience for this trip...'}
                aria-describedby={isOneDayTrip(form) ? 'trip-accommodation-description-hint' : undefined}
              />
              {isOneDayTrip(form) && <p id="trip-accommodation-description-hint" className="text-xs text-dark-muted mt-1">One day: blank uses default.</p>}
            </div>
            <div className="md:col-span-2">
              <MultiImageUploadField
                label="Accommodation Photos"
                value={form.accommodation_photos}
                onChange={urls => setForm(f => ({ ...f, accommodation_photos: urls }))}
                bucket={STORAGE_BUCKET}
                pathPrefix={`trips/${editingTrip ? editingTrip.slug : (slugify(form.title) || 'new-trip')}/accommodation`}
                hint="16:9, e.g. 1280×720px."
                allowUrl
              />
            </div>
          </TabPanel>
          <TabPanel label="Meeting Point" icon={<MapPin size={15} />}>
            <div className="md:col-span-2">
              <label htmlFor="trip-meeting-point" className="block text-sm font-medium text-dark mb-1">Location Name</label>
              <input
                id="trip-meeting-point"
                value={form.meeting_point}
                onChange={e => setForm(f => ({ ...f, meeting_point: e.target.value }))}
                className={inputClass}
                placeholder="e.g. Shimla Bus Stand"
              />
              <div className="grid grid-cols-2 gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setMapPickerOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-md border-2 border-primary px-3 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 bg-primary text-white hover:bg-primary-dark"
                  title="Pick this location on a map without leaving the page"
                >
                  <MapPin size={16} aria-hidden="true" /> Pick on Map
                </button>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(form.meeting_point || form.destination)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={e => { if (!form.meeting_point.trim() && !form.destination.trim()) e.preventDefault(); }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-md border-2 border-primary px-3 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 text-primary hover:bg-primary hover:text-white"
                  title="Opens Google Maps in a new tab, already searching for this"
                >
                  Find on Maps <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span>
                </a>
              </div>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="trip-meeting-address" className="block text-sm font-medium text-dark mb-1">Address</label>
              <textarea
                id="trip-meeting-address"
                value={form.meeting_address}
                onChange={e => setForm(f => ({ ...f, meeting_address: e.target.value }))}
                className={`${inputClass} resize-none`}
                rows={2}
                placeholder="e.g. Cart Road, Shimla 171001"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="trip-meeting-map-url" className="block text-sm font-medium text-dark mb-1">Google Maps Link</label>
              <input
                id="trip-meeting-map-url"
                value={form.meeting_point_map_url}
                onChange={e => setForm(f => ({ ...f, meeting_point_map_url: e.target.value }))}
                aria-describedby="trip-meeting-map-url-hint"
                className={inputClass}
                placeholder="Paste the link here"
              />
              <p id="trip-meeting-map-url-hint" className="text-xs text-dark-muted mt-1.5">
                Maps → Share → Copy link.
                {form.meeting_point_map_url.trim() && (
                  <>
                    {' '}
                    <a
                      href={safeHref(form.meeting_point_map_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary font-medium hover:underline"
                    >
                      Open this link <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </>
                )}
              </p>
            </div>

            <div className="md:col-span-2 grid grid-cols-2 gap-x-3 sm:gap-x-4 items-start">
              <div>
                <label htmlFor="trip-meeting-time" className="block text-sm font-medium text-dark mb-1">Time</label>
                <input
                  id="trip-meeting-time"
                  value={form.meeting_time}
                  onChange={e => setForm(f => ({ ...f, meeting_time: e.target.value }))}
                  className={inputClass}
                  placeholder="e.g. 7:00 AM"
                />
              </div>
              <div>
                <label htmlFor="trip-meeting-terminal" className="block text-sm font-medium text-dark mb-1">Terminal</label>
                <input
                  id="trip-meeting-terminal"
                  value={form.meeting_terminal}
                  onChange={e => setForm(f => ({ ...f, meeting_terminal: e.target.value }))}
                  className={inputClass}
                  placeholder="e.g. Terminal 2"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="trip-meeting-details" className="block text-sm font-medium text-dark mb-1">Details</label>
              <textarea
                id="trip-meeting-details"
                value={form.meeting_details}
                onChange={e => setForm(f => ({ ...f, meeting_details: e.target.value }))}
                aria-describedby="trip-meeting-details-hint"
                className={`${inputClass} resize-none`}
                rows={2}
                placeholder="e.g. Ulaa placard at arrivals"
              />
              <p id="trip-meeting-details-hint" className="text-xs text-dark-muted mt-1.5">
                Blank shows "to be communicated".
              </p>
            </div>
          </TabPanel>
          <TabPanel label="Trip Leader" icon={<UserCircle size={15} />}>
            <div className="md:col-span-2">
              <label htmlFor="trip-leader-select" className="block text-sm font-medium text-dark mb-1">Assign Trip Leader</label>
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <Select
                    inputId="trip-leader-select"
                    value={form.trip_leader_id}
                    onChange={id => setForm(f => ({ ...f, trip_leader_id: id }))}
                    options={[
                      { value: '', label: 'Not linked - no trip leader shown' },
                      ...tripLeaders.map(l => ({ value: l.id, label: l.designation ? `${l.name} - ${l.designation}` : l.name })),
                    ]}
                    placeholder="Select a trip leader..."
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onManageLeader({ create: true })}
                  className={`${addBtn} h-11! sm:h-9! focus-visible:ring-2 focus-visible:ring-primary`}
                  aria-label="Add a new trip leader"
                >
                  <Plus size={13} aria-hidden="true" /> Add
                </button>
              </div>
            </div>
            {(() => {
              const leader = tripLeaders.find(l => l.id === form.trip_leader_id);
              if (!leader) return null;
              return (
                <div className="md:col-span-2">
                  <div className="flex gap-3 items-start bg-background-warm/60 rounded-md p-3">
                    {leader.photo ? (
                      <img src={leader.photo} alt="" className="w-14 h-14 rounded-full object-cover flex-shrink-0" />
                    ) : (
                      <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <span className="text-primary font-display font-bold">{leader.name.charAt(0)}</span>
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-medium text-dark">{leader.name}</p>
                      {leader.designation && <p className="text-primary text-xs font-semibold">{leader.designation}</p>}
                      {leader.description && (
                        <p className="text-dark-muted text-xs mt-0.5 whitespace-pre-line line-clamp-3">{leader.description}</p>
                      )}
                      <button
                        type="button"
                        onClick={() => onManageLeader({ leaderId: leader.id })}
                        className={`${addBtn} mt-2 focus-visible:ring-2 focus-visible:ring-primary`}
                      >
                        <PencilSimple size={13} aria-hidden="true" /> Edit this leader
                      </button>
                      <p className="text-2xs text-dark-muted mt-1">Unsaved changes are kept.</p>
                    </div>
                  </div>
                </div>
              );
            })()}
          </TabPanel>
          <TabPanel label="End Banner" icon={<ImageIcon size={15} />}>
            <div className="md:col-span-2">
              <ImageUploadField
                label="Banner Image"
                value={form.end_banner.image}
                onChange={url => setForm(f => ({ ...f, end_banner: { ...f.end_banner, image: url } }))}
                bucket={STORAGE_BUCKET}
                pathPrefix="trip-end-banners"
                fileNamePrefix={editingTrip ? editingTrip.slug : (slugify(form.title) || undefined)}
                hint="Wide, min 1600×900px."
                allowUrl
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="trip-end-banner-heading" className="block text-sm font-medium text-dark mb-1">Heading (left side)</label>
              <input
                id="trip-end-banner-heading" aria-describedby="trip-end-banner-heading-hint"
                value={form.end_banner.heading}
                onChange={e => setForm(f => ({ ...f, end_banner: { ...f.end_banner, heading: e.target.value } }))}
                className={inputClass}
                placeholder="e.g. Ready to Experience the Magic?"
              />
              <p id="trip-end-banner-heading-hint" className="text-xs text-dark-muted mt-1">Main banner heading.</p>
            </div>
            <div className="md:col-span-2">
              <label htmlFor="trip-end-banner-description" className="block text-sm font-medium text-dark mb-1">Description</label>
              <textarea
                id="trip-end-banner-description" aria-describedby="trip-end-banner-description-hint"
                value={form.end_banner.description}
                onChange={e => setForm(f => ({ ...f, end_banner: { ...f.end_banner, description: e.target.value } }))}
                rows={3}
                className={`${inputClass} resize-none`}
                placeholder="A short compelling call-to-action paragraph..."
              />
              <p id="trip-end-banner-description-hint" className="text-xs text-dark-muted mt-1">Shown below the heading.</p>
            </div>
            <div className="md:col-span-2 grid grid-cols-2 gap-x-3 sm:gap-x-4 items-start">
            <div>
              <label htmlFor="trip-end-banner-cta-label" className="block text-sm font-medium text-dark mb-1"><ShortLabel full="CTA Button Label" short="Button Label" /></label>
              <input
                id="trip-end-banner-cta-label"
                value={form.end_banner.cta_label}
                onChange={e => setForm(f => ({ ...f, end_banner: { ...f.end_banner, cta_label: e.target.value } }))}
                className={inputClass}
                placeholder="Book Your Seat"
                aria-describedby="trip-end-banner-cta-label-hint"
              />
              <p id="trip-end-banner-cta-label-hint" className="text-xs text-dark-muted mt-1">Blank = no button.</p>
            </div>
            <div>
              <label htmlFor="trip-end-banner-cta-url" className="block text-sm font-medium text-dark mb-1"><ShortLabel full="CTA URL" short="Button Link" /></label>
              <input
                id="trip-end-banner-cta-url"
                value={form.end_banner.cta_url}
                onChange={e => setForm(f => ({ ...f, end_banner: { ...f.end_banner, cta_url: e.target.value } }))}
                className={inputClass}
                placeholder="#booking"
                aria-describedby="trip-end-banner-cta-url-hint"
              />
              <p id="trip-end-banner-cta-url-hint" className="text-xs text-dark-muted mt-1">Blank = booking form.</p>
            </div>
            </div>
          </TabPanel>
          <TabPanel label="Terms & Conditions" icon={<FileText size={15} />}>
            <div className="md:col-span-2">
              <TermsEditor
                value={form.terms_and_conditions}
                onChange={terms_and_conditions => setForm(f => ({ ...f, terms_and_conditions }))}
              />
            </div>
          </TabPanel>
          <TabPanel label="FAQs" icon={<Question size={15} />}>
            <div className="md:col-span-2">
              <FAQEditor
                value={form.faqs}
                onChange={faqs => setForm(f => ({ ...f, faqs }))}
              />
            </div>
          </TabPanel>
          <TabPanel label="Cancellation Policy" icon={<ShieldCheck size={15} />}>
            <div className="md:col-span-2">
              <CancellationPolicyEditor
                value={form.cancellation_policy}
                onChange={cancellation_policy => setForm(f => ({ ...f, cancellation_policy }))}
              />
            </div>
          </TabPanel>
          <TabPanel label="Publish" icon={<RocketLaunch size={15} />}>
            <div className="md:col-span-2 space-y-3">
              <p className="text-sm font-medium text-dark">Status</p>
              <div className="space-y-2">
                {([
                  { value: 'draft' as const, label: 'Draft', desc: 'Hidden on the public site.' },
                  { value: 'coming_soon' as const, label: 'Coming Soon', desc: 'Public, but only the cover image and title show. Price, dates, seats and details stay hidden.' },
                  { value: 'published' as const, label: 'Published', desc: 'Public and bookable.' },
                ]).map(opt => (
                  <label key={opt.value} className={`flex items-start gap-3 rounded-md border-2 p-3 cursor-pointer transition-colors ${form.status === opt.value ? 'border-primary bg-primary/5' : 'border-background-warm bg-background'}`}>
                    <input
                      type="radio"
                      name="status"
                      checked={form.status === opt.value}
                      onChange={() => setForm(f => ({ ...f, status: opt.value }))}
                      className="w-4 h-4 accent-primary mt-0.5 flex-shrink-0"
                    />
                    <span>
                      <span className="block text-sm font-medium text-dark">{opt.label}</span>
                      <span className="block text-xs text-dark-muted mt-0.5">{opt.desc}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </TabPanel>
        </Tabs>
        </div>
      </Modal>

      <MeetingPointMapPicker
        isOpen={mapPickerOpen}
        onClose={() => setMapPickerOpen(false)}
        initialQuery={form.meeting_point || form.destination}
        onSelect={({ name, address, mapUrl }) => {
          setForm(f => ({
            ...f,
            meeting_point: name,
            meeting_address: address || f.meeting_address,
            meeting_point_map_url: mapUrl,
          }));
        }}
      />
    </>
  );
}
