import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Plus,
  PencilSimple as Edit2,
  Trash as Trash2,
  Eye,
  EyeSlash as EyeOff,
  Star,
  CaretUp as ChevronUp,
  CaretDown as ChevronDown,
  MapPin,
} from '@phosphor-icons/react';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import ImageUploadField from '../../components/ui/ImageUploadField';
import { deleteImageByUrl, getAllUpcomingTripsAdmin, getAllCompletedTripsAdmin, getEnquiries } from '../../services/api';
import { useConfirm } from '../../components/ui/useConfirm';
import type { Enquiry, Testimonial, TestimonialsSectionContent } from '../../types/types-index';
import { slugify, formatDate } from '../../utils/utils-index';
import { isBooked } from '../enquiries/AdminEnquiriesShared';
import { makeTempId } from '../useAdminHomePage';
import { FORM_INPUT_CLASS as inputClass } from '../../constants/formStyles';
import { usePhotoDiscardOnClose } from '../usePhotoDiscardOnClose';
import { STORAGE_BUCKET } from '../../constants/storage';

interface TestimonialForm {
  name: string;
  photo: string;
  review: string;
  rating: number;
  destination: string;
  is_published: boolean;
}

const emptyForm: TestimonialForm = {
  name: '', photo: '', review: '', rating: 5, destination: '', is_published: true,
};

// A trip that can be picked when adding a testimonial (upcoming or completed).
interface TripChoice {
  id: string;
  title: string;
  destination: string;
  date: string;
}


export default function TestimonialsSection({
  sectionText,
  setSectionText,
  items,
  setItems,
  sectionRef,
}: {
  sectionText: TestimonialsSectionContent;
  setSectionText: React.Dispatch<React.SetStateAction<TestimonialsSectionContent>>;
  items: Testimonial[];
  setItems: React.Dispatch<React.SetStateAction<Testimonial[]>>;
  sectionRef: (el: HTMLDivElement | null) => void;
}) {
  const confirm = useConfirm();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<TestimonialForm>(emptyForm);

  // "Add" flow: pick a trip -> pick a traveller on it -> write the review.
  // Trips and booked travellers are loaded when the Add popup opens.
  const [tripId, setTripId] = useState('');
  const [enquiryId, setEnquiryId] = useState('');
  const [manualEntry, setManualEntry] = useState(false);
  const [pickerData, setPickerData] = useState<{ trips: TripChoice[]; allTrips: TripChoice[]; enquiries: Enquiry[] } | null>(null);
  const [pickerError, setPickerError] = useState(false);

  const setSectionField = (key: keyof TestimonialsSectionContent, value: string) => {
    setSectionText(s => ({ ...s, [key]: value }));
  };

  const photoDiscard = usePhotoDiscardOnClose(STORAGE_BUCKET);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm, is_published: true });
    setTripId('');
    setEnquiryId('');
    setManualEntry(false);
    photoDiscard.track('');
    setModalOpen(true);
  };

  // Fetch trips + enquiries the first time the Add or Edit popup opens (re-fetched
  // after an error so a retry works). Only booked, non-cancelled travellers
  // are offered, same isBooked() test the Enquiries and Check-in pages use.
  const needsPickerData = modalOpen && !manualEntry && !pickerData && !pickerError;
  useEffect(() => {
    if (!needsPickerData) return;
    let cancelled = false;
    Promise.all([getAllUpcomingTripsAdmin(), getAllCompletedTripsAdmin(), getEnquiries()])
      .then(([upcoming, completed, enquiries]) => {
        if (cancelled) return;
        const trips: TripChoice[] = [
          ...upcoming.map(t => ({ id: t.id, title: t.title, destination: t.destination, date: t.start_date })),
          ...completed.map(t => ({ id: t.id, title: t.title, destination: t.destination, date: t.trip_date })),
        ];
        const withTravellers = new Set(enquiries.filter(isBooked).map(e => e.trip_id));
        setPickerData({
          trips: trips.filter(t => withTravellers.has(t.id)).sort((a, b) => b.date.localeCompare(a.date)),
          allTrips: trips,
          enquiries,
        });
      })
      .catch(err => {
        console.error(err);
        if (!cancelled) setPickerError(true);
      });
    return () => { cancelled = true; };
  }, [needsPickerData]);

  const selectedTrip = pickerData?.trips.find(t => t.id === tripId);
  const travellers = useMemo(
    () => (pickerData?.enquiries ?? [])
      .filter(e => e.trip_id === tripId && isBooked(e))
      .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [pickerData, tripId],
  );

  const tripLabel = (t: TripChoice) =>
    `${t.title} · ${formatDate(t.date, { day: 'numeric', month: 'short', year: 'numeric' })}`;

  // Edit popup: the same trips as Add, plus the testimonial's current trip even if
  // it no longer has booked travellers, plus a way to leave it unlinked.
  const editTripOptions = useMemo(() => {
    if (!pickerData) return [];
    const list = [...pickerData.trips];
    if (tripId && !list.some(t => t.id === tripId)) {
      const linked = pickerData.allTrips.find(t => t.id === tripId);
      if (linked) list.unshift(linked);
    }
    return [
      { value: '', label: 'Not linked to a trip' },
      ...list.map(t => ({ value: t.id, label: tripLabel(t) })),
    ];
  }, [pickerData, tripId]);

  // Changing the trip on an existing testimonial: the old traveller link belonged to
  // the old trip, so it is cleared. Name and destination are left as typed.
  const changeEditTrip = (id: string) => {
    setTripId(id);
    setEnquiryId('');
  };

  const pickTrip = (id: string) => {
    setTripId(id);
    setEnquiryId('');
    const trip = pickerData?.trips.find(t => t.id === id);
    setForm(f => ({ ...f, name: '', destination: trip?.destination ?? '' }));
  };

  const pickTraveller = (id: string) => {
    setEnquiryId(id);
    const person = travellers.find(e => e.id === id);
    if (person) setForm(f => ({ ...f, name: person.full_name, destination: selectedTrip?.destination ?? f.destination }));
  };

  const alreadyAdded = (name: string, destination: string) =>
    items.some(i => i.name.trim().toLowerCase() === name.trim().toLowerCase()
      && (i.destination || '').trim().toLowerCase() === destination.trim().toLowerCase());

  const canSave = form.name.trim() !== '' && form.review.trim() !== '';

  const openEdit = (t: Testimonial) => {
    setEditingId(t.id);
    setForm({
      name: t.name, photo: t.photo || '', review: t.review, rating: t.rating,
      destination: t.destination || '', is_published: t.is_published,
    });
    setTripId(t.trip_id ?? '');
    setEnquiryId(t.enquiry_id ?? '');
    setManualEntry(false);
    photoDiscard.track(t.photo || '');
    setModalOpen(true);
  };

  const closeModal = () => {
    photoDiscard.discardIfUnsaved(form.photo);
    setModalOpen(false);
  };

  // Commits the form into the local list only — the actual create/update
  // DB call happens when the page's Save button is clicked (see
  // useAdminHomePage.handleSave).
  const handleFormSave = () => {
    if (!canSave) return;
    if (editingId) {
      setItems(prev => prev.map(t => (t.id === editingId
        ? { ...t, ...form, trip_id: tripId || null, enquiry_id: enquiryId || null }
        : t)));
    } else {
      setItems(prev => [...prev, {
        id: makeTempId(),
        ...form,
        trip_id: manualEntry ? null : (tripId || null),
        enquiry_id: manualEntry ? null : (enquiryId || null),
        sort_order: prev.length,
        created_at: new Date().toISOString(),
      }]);
    }
    photoDiscard.markCommitted();
    setModalOpen(false);
  };

  // Existing (already-saved) testimonials are only removed from the
  // working list here — the DB row + photo cleanup happen on the page's
  // Save (see useAdminHomePage.handleSave). A brand new, not-yet-saved
  // testimonial's photo can be cleaned up immediately.
  const handleDelete = async (t: Testimonial) => {
    if (!(await confirm({ message: 'Delete this testimonial?', confirmLabel: 'Delete' }))) return;
    if (t.id.startsWith('new-') && t.photo) {
      deleteImageByUrl(STORAGE_BUCKET, t.photo).catch(() => {});
    }
    setItems(prev => prev.filter(i => i.id !== t.id));
  };

  const togglePublish = (t: Testimonial) => {
    setItems(prev => prev.map(i => (i.id === t.id ? { ...i, is_published: !i.is_published } : i)));
  };

  const move = (index: number, dir: -1 | 1) => {
    setItems(prev => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const arr = [...prev];
      [arr[index], arr[target]] = [arr[target], arr[index]];
      return arr;
    });
  };

  return (
    <div ref={sectionRef} data-section={3} className="scroll-mt-4 space-y-6">
      <div>
        <h2 className="font-display text-lg font-bold text-dark pb-3 border-b border-background-warm">Testimonials</h2>
        <p className="text-xs text-dark-muted mt-2">The "Real Stories" section shown on the homepage.</p>
      </div>

      <div className="bg-white rounded-lg shadow-card p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-dark">Section Text</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="test-sub-heading" className="block text-sm font-medium text-dark mb-1">Eyebrow Text</label>
            <p className="text-2xs text-dark-muted leading-snug mb-1.5">Small script tagline shown above the heading.</p>
            <textarea
              id="test-sub-heading"
              value={sectionText.sub_heading}
              onChange={e => setSectionField('sub_heading', e.target.value)}
              rows={1}
              className={`${inputClass} h-16 resize-none`}
              placeholder="Real Stories"
            />
          </div>
          <div>
            <label htmlFor="test-heading" className="block text-sm font-medium text-dark mb-1">Main Heading</label>
            <p className="text-2xs text-dark-muted leading-snug mb-1.5">The big bold heading itself.</p>
            <textarea
              id="test-heading"
              value={sectionText.heading}
              onChange={e => setSectionField('heading', e.target.value)}
              rows={1}
              className={`${inputClass} h-16 resize-none`}
              placeholder="What our travelers say."
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="test-subheading" className="block text-sm font-medium text-dark mb-1">Supporting Text</label>
            <p className="text-2xs text-dark-muted leading-snug mb-1.5">Paragraph shown below the heading.</p>
            <textarea
              id="test-subheading"
              value={sectionText.subheading}
              onChange={e => setSectionField('subheading', e.target.value)}
              rows={2}
              className={`${inputClass} h-16 resize-none`}
            />
          </div>
        </div>
      </div>

      <div className="flex justify-between items-center">
        <p className="text-dark-muted">{items.length} testimonials</p>
        <Button variant="primary" size="sm" onClick={openCreate}><Plus size={16} aria-hidden="true" /> Add Testimonial</Button>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-16 text-dark-muted bg-white rounded-lg shadow-card">No testimonials yet.</div>
      ) : (
        <>
          {/* Mobile (below sm): a card per testimonial — the desktop table's
              hidden md/lg columns (destination, rating, review) meant a phone
              was left with only a cramped name/status/actions row, so this
              gives every field room to breathe instead. */}
          <div className="sm:hidden space-y-3">
            {items.map((t, index) => (
              <motion.div
                key={t.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-white rounded-lg shadow-card p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {t.photo ? (
                      <img src={t.photo} alt={t.name} className="w-10 h-10 rounded-full object-cover flex-shrink-0" loading="lazy" decoding="async" />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-background-warm flex-shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-dark truncate">{t.name}</p>
                      {t.destination && (
                        <p className="flex items-center gap-1 text-xs text-dark-muted truncate">
                          <MapPin size={11} className="flex-shrink-0" aria-hidden="true" />
                          {t.destination}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className={`shrink-0 text-2xs font-button font-semibold px-2 py-1 rounded-md whitespace-nowrap ${t.is_published ? 'bg-success-bg text-success-fg' : 'bg-background-warm text-dark-muted'}`}>
                    {t.is_published ? 'Published' : 'Draft'}
                  </span>
                </div>

                <div className="flex items-center gap-0.5" aria-label={`${t.rating} out of 5 stars`}>
                  {Array.from({ length: t.rating }).map((_, i) => <Star key={i} size={13} weight="fill" className="text-secondary" aria-hidden="true" />)}
                </div>

                <p className="text-sm text-dark-muted leading-relaxed line-clamp-3">{t.review}</p>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-background-warm">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => move(index, -1)}
                      disabled={index === 0}
                      aria-label={`Move ${t.name}'s testimonial up`}
                      className="p-2 rounded-full text-dark-muted hover:bg-background disabled:opacity-30 disabled:pointer-events-none min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
                    >
                      <ChevronUp size={15} aria-hidden="true" />
                    </button>
                    <button
                      onClick={() => move(index, 1)}
                      disabled={index === items.length - 1}
                      aria-label={`Move ${t.name}'s testimonial down`}
                      className="p-2 rounded-full text-dark-muted hover:bg-background disabled:opacity-30 disabled:pointer-events-none min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
                    >
                      <ChevronDown size={15} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => togglePublish(t)} aria-label={t.is_published ? `Unpublish ${t.name}'s testimonial` : `Publish ${t.name}'s testimonial`} className="p-2 rounded-full hover:bg-background text-dark-muted hover:text-primary transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]">
                      {t.is_published ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    </button>
                    <button onClick={() => openEdit(t)} aria-label={`Edit ${t.name}'s testimonial`} className="p-2 rounded-full hover:bg-background text-dark-muted hover:text-primary transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"><Edit2 size={16} aria-hidden="true" /></button>
                    <button onClick={() => handleDelete(t)} aria-label={`Delete ${t.name}'s testimonial`} className="p-2 rounded-full hover:bg-primary/5 text-dark-muted hover:text-primary transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"><Trash2 size={16} aria-hidden="true" /></button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Desktop (sm and up): the full table. */}
          <div className="hidden sm:block bg-white rounded-lg shadow-card overflow-hidden">
            <div className="overflow-x-auto scrollbar-hide">
              <table className="w-full text-sm">
                <thead className="bg-background-warm text-dark font-medium">
                  <tr>
                    <th className="px-4 py-4 text-left">Traveler</th>
                    <th className="px-4 py-4 text-left hidden md:table-cell">Destination</th>
                    <th className="px-4 py-4 text-left hidden md:table-cell">Rating</th>
                    <th className="px-4 py-4 text-left hidden lg:table-cell">Review</th>
                    <th className="px-4 py-4 text-center">Status</th>
                    <th className="px-4 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-background-warm">
                  {items.map((t, index) => (
                    <motion.tr key={t.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hover:bg-background/50">
                      <td className="px-4 py-4 font-medium text-dark">
                        <div className="flex items-center gap-2">
                          <div className="flex flex-col">
                            <button onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move ${t.name}'s testimonial up`} className="p-0.5 rounded-md hover:bg-background disabled:opacity-30 text-dark-muted min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"><ChevronUp size={12} aria-hidden="true" /></button>
                            <button onClick={() => move(index, 1)} disabled={index === items.length - 1} aria-label={`Move ${t.name}'s testimonial down`} className="p-0.5 rounded-md hover:bg-background disabled:opacity-30 text-dark-muted min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"><ChevronDown size={12} aria-hidden="true" /></button>
                          </div>
                          {t.photo && <img src={t.photo} alt={t.name} className="w-8 h-8 rounded-full object-cover" loading="lazy" decoding="async" />}
                          <span className="truncate max-w-[140px]">{t.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-dark-muted hidden md:table-cell">{t.destination}</td>
                      <td className="px-4 py-4 text-dark-muted hidden md:table-cell">
                        <div className="flex items-center gap-0.5" aria-label={`${t.rating} out of 5 stars`}>
                          {Array.from({ length: t.rating }).map((_, i) => <Star key={i} size={12} weight="fill" className="text-secondary" aria-hidden="true" />)}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-dark-muted hidden lg:table-cell max-w-[280px] truncate">{t.review}</td>
                      <td className="px-4 py-4 text-center">
                        <span className={`text-xs font-button font-semibold px-3 py-1 rounded-md ${t.is_published ? 'bg-success-bg text-success-fg' : 'bg-background-warm text-dark-muted'}`}>
                          {t.is_published ? 'Published' : 'Draft'}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={() => togglePublish(t)} aria-label={t.is_published ? `Unpublish ${t.name}'s testimonial` : `Publish ${t.name}'s testimonial`} className="p-2 rounded-full hover:bg-background text-dark-muted hover:text-primary transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]">
                            {t.is_published ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                          </button>
                          <button onClick={() => openEdit(t)} aria-label={`Edit ${t.name}'s testimonial`} className="p-2 rounded-full hover:bg-background text-dark-muted hover:text-primary transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"><Edit2 size={16} aria-hidden="true" /></button>
                          <button onClick={() => handleDelete(t)} aria-label={`Delete ${t.name}'s testimonial`} className="p-2 rounded-full hover:bg-primary/5 text-dark-muted hover:text-primary transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"><Trash2 size={16} aria-hidden="true" /></button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <Modal isOpen={modalOpen} onClose={closeModal} title={editingId ? 'Edit Testimonial' : 'Add Testimonial'} size="lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {editingId || manualEntry ? (
            <>
              <div>
                <label htmlFor="test-name" className="block text-sm font-medium text-dark mb-1">Name *</label>
                <input id="test-name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className={inputClass} placeholder="e.g. Priya Sharma" />
              </div>
              <div>
                <label htmlFor="test-destination" className="block text-sm font-medium text-dark mb-1">Destination</label>
                <input id="test-destination" value={form.destination} onChange={e => setForm(f => ({ ...f, destination: e.target.value }))} className={inputClass} placeholder="e.g. Spiti Valley" />
              </div>
              {editingId && (
                <div className="md:col-span-2">
                  <label htmlFor="test-edit-trip" className="block text-sm font-medium text-dark mb-1">Trip</label>
                  {pickerError ? (
                    <p className="text-xs text-primary">
                      Could not load trips.{' '}
                      <button type="button" onClick={() => setPickerError(false)} className="font-semibold underline min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">Try again</button>
                    </p>
                  ) : !pickerData ? (
                    <p className="text-xs text-dark-muted py-2">Loading trips…</p>
                  ) : (
                    <Select
                      inputId="test-edit-trip"
                      value={tripId}
                      onChange={changeEditTrip}
                      placeholder="Not linked to a trip"
                      options={editTripOptions}
                    />
                  )}
                </div>
              )}
              {manualEntry && !editingId && (
                <div className="md:col-span-2 -mt-2">
                  <button type="button" onClick={() => setManualEntry(false)} className="text-xs font-button font-semibold text-primary hover:underline min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
                    ← Pick from trip travellers instead
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div>
                <label htmlFor="test-trip" className="block text-sm font-medium text-dark mb-1">1. Trip *</label>
                {pickerError ? (
                  <p className="text-xs text-primary">
                    Could not load trips.{' '}
                    <button type="button" onClick={() => setPickerError(false)} className="font-semibold underline min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">Try again</button>
                  </p>
                ) : !pickerData ? (
                  <p className="text-xs text-dark-muted py-2">Loading trips…</p>
                ) : pickerData.trips.length === 0 ? (
                  <p className="text-xs text-dark-muted py-2">No trips with booked travellers yet.</p>
                ) : (
                  <Select
                    inputId="test-trip"
                    value={tripId}
                    onChange={pickTrip}
                    placeholder="Choose a trip"
                    options={pickerData.trips.map(t => ({ value: t.id, label: tripLabel(t) }))}
                  />
                )}
              </div>
              <div>
                <label htmlFor="test-traveller" className="block text-sm font-medium text-dark mb-1">2. Traveller *</label>
                <Select
                  inputId="test-traveller"
                  value={enquiryId}
                  onChange={pickTraveller}
                  disabled={!tripId}
                  placeholder={tripId ? 'Choose a traveller' : 'Pick a trip first'}
                  options={travellers.map(e => ({
                    value: e.id,
                    label: alreadyAdded(e.full_name, selectedTrip?.destination ?? '') ? `${e.full_name} (already added)` : e.full_name,
                  }))}
                />
              </div>
              <div className="md:col-span-2 -mt-2">
                <button type="button" onClick={() => { setManualEntry(true); setTripId(''); setEnquiryId(''); setForm(f => ({ ...f, name: '', destination: '' })); }} className="text-xs font-button font-semibold text-dark-muted hover:text-primary hover:underline min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
                  Reviewer not in the list? Type the name manually
                </button>
              </div>
            </>
          )}
          <div>
            <label htmlFor="test-rating" className="block text-sm font-medium text-dark mb-1">{editingId || manualEntry ? 'Rating' : '3. Rating'}</label>
            <Select
              inputId="test-rating"
              value={form.rating}
              onChange={val => setForm(f => ({ ...f, rating: val }))}
              options={[5, 4, 3, 2, 1].map(n => ({ value: n, label: `${n} star${n > 1 ? 's' : ''}` }))}
            />
          </div>
          <div>
            <ImageUploadField
              label="Photo"
              value={form.photo}
              onChange={url => setForm(f => ({ ...f, photo: url }))}
              bucket={STORAGE_BUCKET}
              pathPrefix="testimonial-photos"
              fileNamePrefix={slugify(form.name) || undefined}
              hint="Square, min 200×200px, face centered. Shown as a small circular avatar."
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="test-review" className="block text-sm font-medium text-dark mb-1">{editingId || manualEntry ? 'Review *' : '4. Review *'}</label>
            <textarea
              id="test-review"
              value={form.review}
              onChange={e => setForm(f => ({ ...f, review: e.target.value }))}
              rows={5}
              className={`${inputClass} resize-none`}
              placeholder="Her words, in her voice. Mention what she loved: the people, the place, feeling safe, a moment she still talks about."
            />
          </div>
          <div className="md:col-span-2 flex items-center gap-3">
            <input type="checkbox" id="tpub" checked={form.is_published} onChange={e => setForm(f => ({ ...f, is_published: e.target.checked }))} className="w-4 h-4 accent-primary" />
            <label htmlFor="tpub" className="text-sm font-medium text-dark">Publish immediately</label>
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <Button variant="outline" size="md" className="flex-1 max-sm:!px-4 max-sm:!py-2.5 max-sm:!text-sm max-sm:!min-h-[44px]" onClick={closeModal}>Cancel</Button>
          <Button variant="primary" size="md" className="flex-1 max-sm:!px-4 max-sm:!py-2.5 max-sm:!text-sm max-sm:!min-h-[44px]" onClick={handleFormSave} disabled={!canSave}>
            {editingId ? 'Save Changes' : 'Add Testimonial'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
