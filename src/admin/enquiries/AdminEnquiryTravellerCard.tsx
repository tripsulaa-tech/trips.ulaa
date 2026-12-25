import { usePermissions } from '../../context/useAuth';
// Traveller & Trip info sidebar card — split out of AdminEnquiryDetail.tsx.
// The pencil icon turns Full Name/Phone/Email/City/Age/Trip into inline
// inputs right in their existing spots (same layout as the read-only view,
// nothing rearranged) — same fields/save behaviour as the old Edit Details
// modal (useEditEnquiry / AdminEditDetailsModal's field set), just edited
// in place instead of in a popup. Food Preference, Date & Time, Source, and
// Package stay read-only — they're not part of that field set.
import type { Dispatch, SetStateAction } from 'react';
import { WhatsAppIcon } from '../../components/icons/WhatsAppIcon';
import {
  User, Briefcase, Buildings as Building2,
  CalendarBlank as CalendarDays, Globe, Package, Bird,
  Phone as PhoneIcon, EnvelopeSimple, Pencil, Check, X,
} from '@phosphor-icons/react';
import Select from '../../components/ui/Select';
import Button from '../../components/ui/Button';
import { FORM_INPUT_CLASS } from '../../constants/formStyles';
import FoodMark from '../../components/ui/FoodMark';
import type { Enquiry, UpcomingTrip } from '../../types/types-index';
import { formatDate, formatTime, getWhatsAppLink } from '../../utils/utils-index';
import { formatPhone } from '../../utils/formatPhone';
import { isPremiumPackage } from '../../utils/tripOptions';
import { PACKAGE_CONFIG, PACKAGE_OPTIONS, SOURCE_CONFIG, SOURCE_OPTIONS_ALL, FOOD_PREFERENCE_OPTIONS } from './AdminEnquiryCommon';
import type { EditDetailsForm } from './AdminEditDetailsModal';
import {
  validateFullName, validatePhone, validateOptionalEmail, validateOptionalCity, validateOptionalAge,
} from '../../utils/formValidation';
import { getCitySuggestions, getEmailSuggestions } from './AdminEnquiriesShared';
import SuggestionDropdown from '../../components/ui/SuggestionDropdown';
import { useSuggestionField } from '../useSuggestionField';
import { realEmail } from '../../utils/placeholderEmail';

// Phosphor doesn't ship a real WhatsApp glyph (ChatCircle/ChatsCircle are
// generic speech-bubble icons, not the recognizable WhatsApp mark) — same
// path already used by ContactQuickLinks (DataTableChrome) and the
// Activity Timeline, reused here for the WhatsApp row below.
function WhatsAppGlyph({ size }: { size: number }) {
  return (
    <WhatsAppIcon size={size} aria-hidden="true" />
  );
}

interface AdminEnquiryTravellerCardProps {
  enquiry: Enquiry;
  isGeneralContactMessage: boolean;
  editing: boolean;
  editForm: EditDetailsForm;
  setEditForm: Dispatch<SetStateAction<EditDetailsForm>>;
  editTouched: Set<string>;
  setEditTouched: Dispatch<SetStateAction<Set<string>>>;
  trips: UpcomingTrip[];
  savingEdit: boolean;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void | Promise<unknown>;
  // Inside a popup: drop the card chrome and the title (the popup has its own).
  embedded?: boolean;
}

// Compact inline-input style — matches the surrounding "text-dark text-sm
// font-semibold" value text as closely as an <input> can, just with a
// visible edit affordance (border) instead of plain text.
const inlineInputClass =
  'w-full px-2 py-1 rounded-md border-2 border-background-warm bg-white text-dark text-sm font-semibold focus:border-primary outline-none';

export default function AdminEnquiryTravellerCard({
  enquiry, isGeneralContactMessage, editing, editForm, setEditForm, editTouched, setEditTouched,
  trips, savingEdit, onStartEdit, onCancelEdit, onSaveEdit, embedded = false,
}: AdminEnquiryTravellerCardProps) {
  const { can } = usePermissions();
  const canChangeTrip = can('payments') || (!enquiry.booking_id && !enquiry.has_payment);
  const srcCfg = SOURCE_CONFIG[enquiry.source] || SOURCE_CONFIG.other;

  // Same validators (and error copy) as the public BookingForm — see
  // src/utils/formValidation.ts — with email/city/age kept optional here,
  // same reasoning as AdminAddEnquiryModal's validateEnquiryForm.
  const selectedTrip = editForm.trip_id ? trips.find(t => t.id === editForm.trip_id) : undefined;
  const editErrors: { full_name?: string; phone?: string; email?: string; city?: string; age?: string } = {};
  if (!editForm.full_name.trim()) editErrors.full_name = 'Full name is required.';
  else {
    const nameError = validateFullName(editForm.full_name);
    if (nameError !== true) editErrors.full_name = nameError;
  }
  if (!editForm.phone.trim()) editErrors.phone = 'Phone number is required.';
  else {
    const phoneError = validatePhone(editForm.phone);
    if (phoneError !== true) editErrors.phone = phoneError;
  }
  const emailError = validateOptionalEmail(editForm.email);
  if (emailError !== true) editErrors.email = emailError;
  const cityError = validateOptionalCity(editForm.city);
  if (cityError !== true) editErrors.city = cityError;
  const ageError = validateOptionalAge(editForm.age);
  if (ageError !== true) editErrors.age = ageError;
  const hasEditErrors = !!(editErrors.full_name || editErrors.phone || editErrors.email || editErrors.city || editErrors.age);

  const citySuggestField = useSuggestionField(getCitySuggestions, city => {
    setEditForm(f => ({ ...f, city }));
    setEditTouched(prev => new Set(prev).add('city'));
  });
  const emailSuggestField = useSuggestionField(getEmailSuggestions, email => {
    setEditForm(f => ({ ...f, email }));
    setEditTouched(prev => new Set(prev).add('email'));
  });

  const handleSaveClick = () => {
    setEditTouched(new Set(['full_name', 'phone', 'email', 'city', 'age']));
    if (!hasEditErrors) onSaveEdit();
  };

  // Popup version: opens straight into an editable form (app inputs, Select and Buttons).
  // Kept compact: three columns on a wide popup, short labels, Cancel / Save on one footer row.
  if (embedded && editing) {
    const label = 'block text-xs font-medium text-dark mb-1';
    const input = FORM_INPUT_CLASS + ' !py-1.5';
    const err = (key: keyof typeof editErrors, id: string) =>
      editTouched.has(key) && editErrors[key]
        ? <p id={id} role="alert" className="text-danger-fg text-2xs mt-0.5">{editErrors[key]}</p>
        : null;
    const invalid = (key: keyof typeof editErrors) => (editTouched.has(key) && editErrors[key] ? ' !border-danger-fg' : '');
    const readOnlyValue = 'text-dark text-sm font-semibold px-3 py-1.5 rounded-md bg-background-warm/60 truncate';
    const tripPackages = selectedTrip?.trip_options?.packages ?? [];
    const showTripPackage = tripPackages.length > 0 || !!enquiry.package_name;
    return (
      <form
        className="space-y-4"
        onSubmit={ev => { ev.preventDefault(); handleSaveClick(); }}
        noValidate
      >
        <div className="grid grid-cols-2 gap-x-3 gap-y-3">
          <div className="col-span-2">
            <label htmlFor="eq-detail-edit-name" className={label}>Full Name <span className="text-danger-fg">*</span></label>
            <input
              id="eq-detail-edit-name"
              type="text"
              autoFocus
              value={editForm.full_name}
              onChange={e => setEditForm(f => ({ ...f, full_name: e.target.value }))}
              onBlur={() => setEditTouched(prev => new Set(prev).add('full_name'))}
              aria-invalid={editTouched.has('full_name') && !!editErrors.full_name}
              aria-describedby={editTouched.has('full_name') && editErrors.full_name ? 'eq-detail-edit-name-error' : undefined}
              className={input + invalid('full_name')}
              placeholder="e.g. Priya Sharma"
            />
            {err('full_name', 'eq-detail-edit-name-error')}
          </div>

          <div className="max-sm:col-span-2">
            <label htmlFor="eq-detail-edit-phone" className={label}>Phone <span className="text-danger-fg">*</span></label>
            <input
              id="eq-detail-edit-phone"
              type="tel"
              value={editForm.phone}
              onChange={e => setEditForm(f => ({ ...f, phone: e.target.value }))}
              onBlur={() => setEditTouched(prev => new Set(prev).add('phone'))}
              aria-invalid={editTouched.has('phone') && !!editErrors.phone}
              aria-describedby={editTouched.has('phone') && editErrors.phone ? 'eq-detail-edit-phone-error' : undefined}
              className={input + invalid('phone')}
              placeholder="e.g. 98765 43210"
            />
            {err('phone', 'eq-detail-edit-phone-error')}
          </div>

          <div className="max-sm:col-span-2 relative">
            <label htmlFor="eq-detail-edit-email" className={label}>Email</label>
            <input
              id="eq-detail-edit-email"
              type="email"
              value={editForm.email}
              onChange={e => { setEditForm(f => ({ ...f, email: e.target.value })); emailSuggestField.handleInput(e.target.value); }}
              onBlur={() => { setEditTouched(prev => new Set(prev).add('email')); emailSuggestField.close(); }}
              aria-invalid={editTouched.has('email') && !!editErrors.email}
              aria-describedby={editTouched.has('email') && editErrors.email ? 'eq-detail-edit-email-error' : undefined}
              className={input + invalid('email')}
              placeholder="Optional"
            />
            {err('email', 'eq-detail-edit-email-error')}
            {emailSuggestField.open && <SuggestionDropdown items={emailSuggestField.suggestions} onSelect={emailSuggestField.select} />}
          </div>

          <div className="min-w-0 relative">
            <label htmlFor="eq-detail-edit-city" className={label}>City</label>
            <input
              id="eq-detail-edit-city"
              type="text"
              value={editForm.city}
              onChange={e => { setEditForm(f => ({ ...f, city: e.target.value })); citySuggestField.handleInput(e.target.value); }}
              onBlur={() => { setEditTouched(prev => new Set(prev).add('city')); citySuggestField.close(); }}
              aria-invalid={editTouched.has('city') && !!editErrors.city}
              aria-describedby={editTouched.has('city') && editErrors.city ? 'eq-detail-edit-city-error' : undefined}
              className={input + invalid('city')}
              placeholder="Optional"
            />
            {err('city', 'eq-detail-edit-city-error')}
            {citySuggestField.open && <SuggestionDropdown items={citySuggestField.suggestions} onSelect={citySuggestField.select} />}
          </div>

          <div>
            <label htmlFor="eq-detail-edit-age" className={label}>Age</label>
            <input
              id="eq-detail-edit-age"
              type="number"
              min={0}
              value={editForm.age}
              onChange={e => setEditForm(f => ({ ...f, age: e.target.value === '' ? '' : Number(e.target.value) }))}
              onBlur={() => setEditTouched(prev => new Set(prev).add('age'))}
              aria-invalid={editTouched.has('age') && !!editErrors.age}
              aria-describedby={editTouched.has('age') && editErrors.age ? 'eq-detail-edit-age-error' : undefined}
              className={input + invalid('age')}
              placeholder="Optional"
            />
            {err('age', 'eq-detail-edit-age-error')}
          </div>

          <div>
            <label htmlFor="eq-detail-edit-food" className={label}>Food Preference</label>
            <Select
              inputId="eq-detail-edit-food"
              size="sm"
              value={editForm.food_preference}
              onChange={val => setEditForm(f => ({ ...f, food_preference: val as 'veg' | 'non_veg' | '' }))}
              options={FOOD_PREFERENCE_OPTIONS}
            />
          </div>

          <div>
            <label htmlFor="eq-detail-edit-source" className={label}>Source</label>
            <Select
              inputId="eq-detail-edit-source"
              size="sm"
              value={editForm.source}
              onChange={val => setEditForm(f => ({ ...f, source: val as Enquiry['source'] }))}
              options={SOURCE_OPTIONS_ALL}
            />
          </div>

          <div className="col-span-2">
            <label htmlFor="eq-detail-edit-trip" className={label}>Trip</label>
            {canChangeTrip ? (
              <Select
                inputId="eq-detail-edit-trip"
                size="sm"
                value={editForm.trip_id}
                onChange={val => setEditForm(f => ({ ...f, trip_id: val }))}
                options={[{ value: '', label: '- No trip -' }, ...trips.map(t => ({ value: t.id, label: t.title }))]}
              />
            ) : (
              <p className={readOnlyValue}>{enquiry.trip_id ? enquiry.trip_title : 'None - logged without a trip'}</p>
            )}
          </div>

          <div className="max-sm:col-span-2">
            <label htmlFor="eq-detail-edit-package" className={label + ' flex items-baseline justify-between gap-2'}>
              <span>Price Tier</span>
              {enquiry.booking_id && <span className="text-2xs font-normal text-dark-muted">change via Track Payment</span>}
            </label>
            {can('payments') && !enquiry.booking_id ? (
              <Select
                inputId="eq-detail-edit-package"
                size="sm"
                value={editForm.package_type}
                onChange={val => setEditForm(f => ({ ...f, package_type: val as 'early_bird' | 'normal' }))}
                options={PACKAGE_OPTIONS}
              />
            ) : (
              <p id="eq-detail-edit-package" className={readOnlyValue}>{PACKAGE_CONFIG[enquiry.package_type || 'normal'].label}</p>
            )}
          </div>

          {showTripPackage && (
            <div className="max-sm:col-span-2">
              <label htmlFor="eq-detail-edit-trip-package" className={label + ' flex items-baseline justify-between gap-2'}>
                <span>Trip Package</span>
                {enquiry.booking_id && <span className="text-2xs font-normal text-dark-muted">amount unchanged</span>}
              </label>
              {canChangeTrip && tripPackages.length > 0 ? (
                <Select
                  inputId="eq-detail-edit-trip-package"
                  size="sm"
                  value={editForm.trip_package_id}
                  onChange={val => setEditForm(f => ({ ...f, trip_package_id: val }))}
                  options={[{ value: '', label: 'None (base trip)' }, ...tripPackages.map(p => ({ value: p.id, label: p.name }))]}
                />
              ) : (
                <p id="eq-detail-edit-trip-package" className={readOnlyValue}>
                  {isPremiumPackage(enquiry.package_name)
                    ? <span className="premium-gold-text">{enquiry.package_name}</span>
                    : enquiry.package_name || 'None'}
                </p>
              )}
            </div>
          )}

          {canChangeTrip && editForm.trip_id !== (enquiry.trip_id || '') && (
            <p className="sm:col-span-2 text-2xs text-warning-fg bg-warning-bg rounded-md px-2 py-1.5">
              {can('payments') ? 'Check the price in Payment after changing the trip.' : 'The new trip’s price will apply automatically.'}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-background-warm">
          <p className="text-dark-muted text-2xs">
            Created {formatDate(enquiry.created_at, { day: 'numeric', month: 'short', year: 'numeric' })}, {formatTime(enquiry.created_at)}
            <span className="hidden sm:inline"> · edits don&apos;t affect payments or booking status</span>
          </p>
          <div className="grid grid-cols-2 gap-3 w-full sm:w-auto sm:ml-auto">
            <Button type="button" variant="outline" size="sm" className="w-full" onClick={onCancelEdit} disabled={savingEdit}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" className="w-full" loading={savingEdit} disabled={savingEdit}>
              Save changes
            </Button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <div className={embedded ? '' : 'bg-white rounded-lg shadow-card p-4 sm:p-5'}>
      <div className="flex items-start justify-between mb-4">
        <div className="min-w-0">
          {!embedded && (
            <p className="text-dark text-base font-display font-bold flex items-center gap-2">
              <User size={18} className="shrink-0 text-primary" aria-hidden="true" /> Traveller &amp; Trip
            </p>
          )}
          <p className={`text-dark-muted text-xs ${embedded ? '' : 'mt-1'}`}>Who this enquiry is for, their trip, and how to reach them.</p>
        </div>
        {editing ? (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onCancelEdit}
              title="Cancel"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-dark-muted hover:bg-background-warm hover:text-dark transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
            >
              <X size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleSaveClick}
              disabled={savingEdit}
              title={hasEditErrors ? 'Fix the highlighted fields before saving' : 'Save changes'}
              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-white bg-primary hover:opacity-90 disabled:opacity-50 transition-opacity min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
            >
              <Check size={15} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onStartEdit}
            title="Edit these details - fixes who this enquiry is actually about, doesn't affect payments, status, or booking journey"
            className="w-8 h-8 rounded-full bg-primary/10 inline-flex items-center justify-center text-primary hover:bg-primary hover:text-white transition-colors shrink-0 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
          >
            <Pencil size={15} aria-hidden="true" />
          </button>
        )}
      </div>

      {editing && (
        <div className="flex items-center gap-2.5 min-w-0 pb-4 mb-1 border-b border-background-warm">
          <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
            <User size={15} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <label htmlFor="eq-detail-edit-name" className="text-dark-muted text-xs">Full Name</label>
            <input
              id="eq-detail-edit-name"
              type="text"
              value={editForm.full_name}
              onChange={e => setEditForm(f => ({ ...f, full_name: e.target.value }))}
              onBlur={() => setEditTouched(prev => new Set(prev).add('full_name'))}
              aria-describedby={editTouched.has('full_name') && editErrors.full_name ? 'eq-detail-edit-name-error' : undefined}
              className={`${inlineInputClass} mt-0.5`}
              placeholder="e.g. Priya Sharma"
            />
            {editTouched.has('full_name') && editErrors.full_name && <p id="eq-detail-edit-name-error" role="alert" className="text-danger-fg text-xs mt-1">{editErrors.full_name}</p>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-x-3 gap-y-3 pb-4 border-b border-background-warm">
        <div className="flex items-center gap-2.5 min-w-0">
          {!editing && enquiry.phone ? (
            <a
              href={`tel:${enquiry.phone}`}
              title={`Call ${enquiry.full_name}`}
              aria-label={`Call ${enquiry.full_name}`}
              className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0 hover:bg-primary hover:text-white transition-colors"
            >
              <PhoneIcon size={15} aria-hidden="true" />
            </a>
          ) : (
            <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
              <PhoneIcon size={15} aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <label htmlFor="eq-detail-edit-phone" className="text-dark-muted text-xs">Phone</label>
            {editing ? (
              <>
                <input
                  id="eq-detail-edit-phone"
                  type="tel"
                  value={editForm.phone}
                  onChange={e => setEditForm(f => ({ ...f, phone: e.target.value }))}
                  onBlur={() => setEditTouched(prev => new Set(prev).add('phone'))}
                  aria-describedby={editTouched.has('phone') && editErrors.phone ? 'eq-detail-edit-phone-error' : undefined}
                  className={`${inlineInputClass} mt-0.5`}
                  placeholder="e.g. 98765 43210"
                />
                {editTouched.has('phone') && editErrors.phone && <p id="eq-detail-edit-phone-error" role="alert" className="text-danger-fg text-xs mt-1">{editErrors.phone}</p>}
              </>
            ) : (
              <p className="text-dark text-sm font-semibold whitespace-nowrap">{formatPhone(enquiry.phone)}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2.5 min-w-0">
          {!editing && realEmail(enquiry.email) ? (
            <a
              href={`mailto:${realEmail(enquiry.email)}`}
              title={`Email ${enquiry.full_name}`}
              aria-label={`Email ${enquiry.full_name}`}
              className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0 hover:bg-primary hover:text-white transition-colors"
            >
              <EnvelopeSimple size={15} aria-hidden="true" />
            </a>
          ) : (
            <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
              <EnvelopeSimple size={15} aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0 flex-1 relative">
            <label htmlFor="eq-detail-edit-email" className="text-dark-muted text-xs">Email</label>
            {editing ? (
              <>
                <input
                  id="eq-detail-edit-email"
                  type="email"
                  value={editForm.email}
                  onChange={e => { setEditForm(f => ({ ...f, email: e.target.value })); emailSuggestField.handleInput(e.target.value); }}
                  onBlur={() => { setEditTouched(prev => new Set(prev).add('email')); emailSuggestField.close(); }}
                  aria-describedby={editTouched.has('email') && editErrors.email ? 'eq-detail-edit-email-error' : undefined}
                  className={`${inlineInputClass} mt-0.5`}
                  placeholder="Optional"
                />
                {editTouched.has('email') && editErrors.email && <p id="eq-detail-edit-email-error" role="alert" className="text-danger-fg text-xs mt-1">{editErrors.email}</p>}
                {emailSuggestField.open && <SuggestionDropdown items={emailSuggestField.suggestions} onSelect={emailSuggestField.select} />}
              </>
            ) : (
              <p title={realEmail(enquiry.email)} className="text-dark text-sm font-semibold truncate">{realEmail(enquiry.email) || 'No email'}</p>
            )}
          </div>
        </div>
      </div>

      <div className="divide-y divide-background-warm">
        <div className="grid grid-cols-2 gap-x-3 gap-y-3 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
              <Briefcase size={15} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <label htmlFor="eq-detail-edit-trip" className="text-dark-muted text-xs">Trip</label>
              {editing && canChangeTrip ? (
                <div className="mt-0.5">
                  <Select
                    inputId="eq-detail-edit-trip"
                    size="sm"
                    value={editForm.trip_id}
                    onChange={val => setEditForm(f => ({ ...f, trip_id: val }))}
                    options={[{ value: '', label: '- No trip -' }, ...trips.map(t => ({ value: t.id, label: t.title }))]}
                  />
                  {editForm.trip_id !== (enquiry.trip_id || '') && (
                    <p className="text-2xs text-warning-fg bg-warning-bg rounded-md px-2 py-1.5 mt-1.5">
                      {can('payments') ? 'Check the price in Payment after changing the trip.' : 'The new trip’s price will apply automatically.'}
                    </p>
                  )}
                </div>
              ) : (
                <p title={enquiry.trip_id ? enquiry.trip_title : undefined} className="text-dark text-sm font-semibold truncate">
                  {enquiry.trip_id ? enquiry.trip_title : (
                    <span className="text-dark-muted italic font-normal">
                      {isGeneralContactMessage ? 'None - Contact Us message' : 'None - logged without a trip'}
                    </span>
                  )}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
              <User size={15} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <label htmlFor="eq-detail-edit-age" className="text-dark-muted text-xs">Age</label>
              {editing ? (
                <>
                  <input
                    id="eq-detail-edit-age"
                    type="number"
                    min={0}
                    value={editForm.age}
                    onChange={e => setEditForm(f => ({ ...f, age: e.target.value === '' ? '' : Number(e.target.value) }))}
                    onBlur={() => setEditTouched(prev => new Set(prev).add('age'))}
                    aria-describedby={editTouched.has('age') && editErrors.age ? 'eq-detail-edit-age-error' : undefined}
                    className={`${inlineInputClass} mt-0.5`}
                    placeholder="Optional"
                  />
                  {editTouched.has('age') && editErrors.age && <p id="eq-detail-edit-age-error" role="alert" className="text-danger-fg text-xs mt-1">{editErrors.age}</p>}
                </>
              ) : (
                <p className="text-dark text-sm font-semibold truncate">{enquiry.age ?? '-'}</p>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-3 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
              <Building2 size={15} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 relative">
              <label htmlFor="eq-detail-edit-city" className="text-dark-muted text-xs">City</label>
              {editing ? (
                <>
                  <input
                    id="eq-detail-edit-city"
                    type="text"
                    value={editForm.city}
                    onChange={e => { setEditForm(f => ({ ...f, city: e.target.value })); citySuggestField.handleInput(e.target.value); }}
                    onBlur={() => { setEditTouched(prev => new Set(prev).add('city')); citySuggestField.close(); }}
                    aria-describedby={editTouched.has('city') && editErrors.city ? 'eq-detail-edit-city-error' : undefined}
                    className={`${inlineInputClass} mt-0.5`}
                    placeholder="Optional"
                  />
                  {editTouched.has('city') && editErrors.city && <p id="eq-detail-edit-city-error" role="alert" className="text-danger-fg text-xs mt-1">{editErrors.city}</p>}
                  {citySuggestField.open && <SuggestionDropdown items={citySuggestField.suggestions} onSelect={citySuggestField.select} />}
                </>
              ) : (
                <p className="text-dark text-sm font-semibold truncate">{enquiry.city || '-'}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
              <FoodMark type={enquiry.food_preference === 'veg' || enquiry.food_preference === 'non_veg' ? enquiry.food_preference : 'not_set'} size={12} />
            </span>
            <div className="min-w-0 flex-1">
              <label htmlFor="eq-detail-edit-food" className="text-dark-muted text-xs">Food Preference</label>
              {editing ? (
                <div className="mt-0.5">
                  <Select
                    inputId="eq-detail-edit-food"
                    size="sm"
                    value={editForm.food_preference}
                    onChange={val => setEditForm(f => ({ ...f, food_preference: val as 'veg' | 'non_veg' | '' }))}
                    options={FOOD_PREFERENCE_OPTIONS}
                  />
                </div>
              ) : (
                <p className={`text-sm font-semibold truncate flex items-center gap-1 ${
                  enquiry.food_preference === 'veg' ? 'text-success-fg' : enquiry.food_preference === 'non_veg' ? 'text-danger-fg' : 'text-dark'
                }`}>
                  {(enquiry.food_preference === 'veg' || enquiry.food_preference === 'non_veg') && <FoodMark type={enquiry.food_preference} size={11} />}
                  {enquiry.food_preference === 'veg' ? 'Veg' : enquiry.food_preference === 'non_veg' ? 'Non-veg' : '-'}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-3 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
              <CalendarDays size={15} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-dark-muted text-xs">Date &amp; Time</p>
              <p className="text-dark text-sm font-semibold truncate">{formatDate(enquiry.created_at, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              <p className="text-dark-muted text-xs truncate">{formatTime(enquiry.created_at)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
              <Globe size={15} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <label htmlFor="eq-detail-edit-source" className="text-dark-muted text-xs">Source</label>
              {editing ? (
                <div className="mt-0.5">
                  <Select
                    inputId="eq-detail-edit-source"
                    size="sm"
                    value={editForm.source}
                    onChange={val => setEditForm(f => ({ ...f, source: val as Enquiry['source'] }))}
                    options={SOURCE_OPTIONS_ALL}
                  />
                </div>
              ) : (
                <p className="text-dark text-sm font-semibold truncate">{srcCfg.label}</p>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-3 py-4 items-center">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
              {enquiry.package_type === 'early_bird' ? <Bird size={15} aria-hidden="true" /> : <Package size={15} aria-hidden="true" />}
            </span>
            <div className="min-w-0 flex-1">
              <label htmlFor="eq-detail-edit-package" className="text-dark-muted text-xs">Price Tier</label>
              {editing && can('payments') && !enquiry.booking_id ? (
                <div className="mt-0.5">
                  <Select
                    inputId="eq-detail-edit-package"
                    size="sm"
                    value={editForm.package_type}
                    onChange={val => setEditForm(f => ({ ...f, package_type: val as 'early_bird' | 'normal' }))}
                    options={PACKAGE_OPTIONS}
                  />
                </div>
              ) : (
                <p className="text-dark text-sm font-semibold truncate">
                  {PACKAGE_CONFIG[enquiry.package_type || 'normal'].label}
                  {/* Once a booking exists, changing package here would write
                      package_type straight to the row with no price
                      reconciliation — Track Payment's own Package field is
                      the only place that updates both together. */}
                  {editing && enquiry.booking_id && (
                    <span className="block text-2xs text-dark-muted font-normal">Change via Track Payment</span>
                  )}
                </p>
              )}
            </div>
          </div>
          {/* Trip package (Basic / Premium / ...) — only for trips that
              define packages, or a traveler who already picked one. Kept
              separate from the early-bird/normal "Package" above: that one
              is the price tier, this is what the traveler chose to do. */}
          {(() => {
            const tripPackages = selectedTrip?.trip_options?.packages ?? [];
            if (tripPackages.length === 0 && !enquiry.package_name) return null;
            return (
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0">
                  <Package size={15} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <label htmlFor="eq-detail-edit-trip-package" className="text-dark-muted text-xs">Trip Package</label>
                  {editing && canChangeTrip && tripPackages.length > 0 ? (
                    <div className="mt-0.5">
                      <Select
                        inputId="eq-detail-edit-trip-package"
                        size="sm"
                        value={editForm.trip_package_id}
                        onChange={val => setEditForm(f => ({ ...f, trip_package_id: val }))}
                        options={[{ value: '', label: 'None (base trip)' }, ...tripPackages.map(p => ({ value: p.id, label: p.name }))]}
                      />
                      {enquiry.booking_id && (
                        <span className="block text-2xs text-dark-muted mt-0.5">Amount unchanged - adjust via Track Payment / Add-on</span>
                      )}
                    </div>
                  ) : (
                    <p className="text-dark text-sm font-semibold truncate">
                      {isPremiumPackage(enquiry.package_name)
                        ? <span className="premium-gold-text">{enquiry.package_name}</span>
                        : enquiry.package_name || 'None'}
                    </p>
                  )}
                </div>
              </div>
            );
          })()}
          {!editing && enquiry.phone && (
            <div className="flex items-center gap-2.5 min-w-0">
              <a
                href={getWhatsAppLink(enquiry.phone, `Hi ${enquiry.full_name.trim().split(/\s+/)[0]}, following up on your ${enquiry.trip_title ? `${enquiry.trip_title} ` : ''}enquiry with Ulaa - `)}
                target="_blank"
                rel="noopener noreferrer"
                title={`Message ${enquiry.full_name} on WhatsApp`}
                aria-label={`Message ${enquiry.full_name} on WhatsApp`}
                className="w-9 h-9 rounded-full bg-primary/10 text-primary inline-flex items-center justify-center shrink-0 hover:bg-primary hover:text-white transition-colors"
              >
                <WhatsAppGlyph size={15} />
              </a>
              <div className="min-w-0 flex-1">
                <p className="text-dark-muted text-xs">WhatsApp</p>
                <p className="text-dark text-sm font-semibold whitespace-nowrap">{formatPhone(enquiry.phone)}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {enquiry.message && (
        <div className="mt-1 pt-4 border-t border-background-warm">
          <p className="text-dark-muted text-xs mb-1">Message</p>
          <p className="text-dark text-sm whitespace-pre-wrap">{enquiry.message}</p>
        </div>
      )}
    </div>
  );
}
