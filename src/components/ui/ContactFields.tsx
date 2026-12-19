import { useId, useState } from 'react';
import { validateContact, type ContactValues } from '../../utils/contactValidation';
import { INDIAN_CITIES } from '../../constants/indianCities';
import { getEmailDomainSuggestions } from '../../constants/emailDomains';
import { CONTACT_PHONE_DISPLAY } from '../../constants/site';
import KeyboardNavSuggestionDropdown from './KeyboardNavSuggestionDropdown';
import { handleSuggestionKeyDown } from './suggestionKeyNav';

// The same six fields, labels, placeholders, validation and suggestions as the
// "Pack your bags" booking form (BookingForm), so a detail that is accepted
// there is accepted here and vice versa. Used by the account page's contact
// details and by the saved-traveller form.

const MAX_SUGGESTIONS = 6;

interface Props {
  values: ContactValues;
  onChange: (patch: Partial<ContactValues>) => void;
  /** True after the person has tried to save/send once: every error shows, not just those on fields they touched. */
  showAllErrors?: boolean;
  /** Input styling from the host page, so the fields sit naturally inside it. */
  inputClass: string;
}

export default function ContactFields({ values, onChange, showAllErrors = false, inputClass }: Props) {
  const uid = useId();
  const id = (k: string) => `${uid}-${k}`;
  const [touched, setTouched] = useState<Partial<Record<keyof ContactValues, boolean>>>({});
  const [citySuggestions, setCitySuggestions] = useState<string[]>([]);
  const [cityOpen, setCityOpen] = useState(false);
  const [cityIndex, setCityIndex] = useState(-1);
  const [emailSuggestions, setEmailSuggestions] = useState<string[]>([]);
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailIndex, setEmailIndex] = useState(-1);

  const errors = validateContact(values);
  const shown = (k: keyof ContactValues) => (showAllErrors || touched[k] ? errors[k] : undefined);
  const touch = (k: keyof ContactValues) => setTouched(t => (t[k] ? t : { ...t, [k]: true }));

  const labelClass = 'mb-1 block text-xs font-semibold text-dark-muted';
  const errorClass = 'mt-1 text-xs text-danger-fg';
  const cls = (k: keyof ContactValues) => `${inputClass}${shown(k) ? ' !border-danger-border' : ''}`;
  const optional = <span className="font-normal text-dark-muted/75"> Optional</span>;

  const handleCityInput = (value: string) => {
    const trimmed = value.trim().toLowerCase();
    if (trimmed.length === 0) { setCityOpen(false); return; }
    const matches = INDIAN_CITIES.filter(c => c.toLowerCase().startsWith(trimmed)).slice(0, MAX_SUGGESTIONS);
    setCitySuggestions(matches);
    setCityIndex(-1);
    setCityOpen(matches.length > 0);
  };
  const selectCity = (city: string) => {
    onChange({ city });
    touch('city');
    setCityOpen(false);
    setCityIndex(-1);
  };

  const handleEmailInput = (value: string) => {
    const matches = getEmailDomainSuggestions(value, MAX_SUGGESTIONS);
    setEmailSuggestions(matches);
    setEmailIndex(-1);
    setEmailOpen(matches.length > 0);
  };
  const selectEmail = (email: string) => {
    onChange({ email });
    touch('email');
    setEmailOpen(false);
    setEmailIndex(-1);
  };

  const err = (k: keyof ContactValues) => {
    const m = shown(k);
    return m ? <p id={`${id(k)}-error`} role="alert" className={errorClass}>{m}</p> : null;
  };
  const aria = (k: keyof ContactValues) => ({
    'aria-invalid': shown(k) ? true : undefined,
    'aria-describedby': shown(k) ? `${id(k)}-error` : undefined,
    // Lets a parent scroll to the first problem field after a failed save.
    'data-contact-field': k,
  });

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor={id('full_name')} className={labelClass}>Full name *</label>
        <input
          id={id('full_name')}
          className={cls('full_name')}
          value={values.full_name}
          onChange={e => { onChange({ full_name: e.target.value }); touch('full_name'); }}
          onBlur={() => touch('full_name')}
          placeholder="Your full name"
          autoComplete="name"
          maxLength={120}
          {...aria('full_name')}
        />
        {err('full_name')}
      </div>

      <div className="grid grid-cols-[6.5rem_1fr] gap-3">
        <div>
          <label htmlFor={id('age')} className={labelClass}>Age *</label>
          <input
            id={id('age')}
            className={cls('age')}
            type="number"
            inputMode="numeric"
            value={values.age}
            onChange={e => { onChange({ age: e.target.value.slice(0, 3) }); touch('age'); }}
            onBlur={() => touch('age')}
            placeholder="Your age"
            autoComplete="off"
            {...aria('age')}
          />
          {err('age')}
        </div>
        <div className="relative">
          <label htmlFor={id('city')} className={labelClass}>City *</label>
          <input
            id={id('city')}
            className={cls('city')}
            value={values.city}
            onChange={e => { onChange({ city: e.target.value }); touch('city'); handleCityInput(e.target.value); }}
            onBlur={() => { touch('city'); setCityOpen(false); }}
            onKeyDown={e => handleSuggestionKeyDown(e, citySuggestions, cityOpen, cityIndex, setCityIndex, selectCity, setCityOpen)}
            placeholder="Your city"
            autoComplete="address-level2"
            maxLength={80}
            {...aria('city')}
          />
          {err('city')}
          {cityOpen && <KeyboardNavSuggestionDropdown items={citySuggestions} activeIndex={cityIndex} onSelect={selectCity} />}
        </div>
      </div>

      <div>
        <label htmlFor={id('phone')} className={labelClass}>Phone number *</label>
        <input
          id={id('phone')}
          className={cls('phone')}
          type="tel"
          inputMode="tel"
          value={values.phone}
          onChange={e => { onChange({ phone: e.target.value }); touch('phone'); }}
          onBlur={() => touch('phone')}
          placeholder={CONTACT_PHONE_DISPLAY}
          autoComplete="tel"
          maxLength={20}
          {...aria('phone')}
        />
        {err('phone')}
      </div>

      <div className="relative">
        <label htmlFor={id('email')} className={labelClass}>Email *</label>
        <input
          id={id('email')}
          className={cls('email')}
          type="email"
          value={values.email}
          onChange={e => { onChange({ email: e.target.value }); touch('email'); handleEmailInput(e.target.value); }}
          onBlur={() => { touch('email'); setEmailOpen(false); }}
          onKeyDown={e => handleSuggestionKeyDown(e, emailSuggestions, emailOpen, emailIndex, setEmailIndex, selectEmail, setEmailOpen)}
          placeholder="you@example.com"
          autoComplete="email"
          maxLength={120}
          {...aria('email')}
        />
        {err('email')}
        {emailOpen && <KeyboardNavSuggestionDropdown items={emailSuggestions} activeIndex={emailIndex} onSelect={selectEmail} />}
      </div>

      <div>
        <label htmlFor={id('emergency_contact')} className={labelClass}>Emergency contact{optional}</label>
        <input
          id={id('emergency_contact')}
          className={cls('emergency_contact')}
          type="tel"
          inputMode="tel"
          value={values.emergency_contact}
          onChange={e => { onChange({ emergency_contact: e.target.value }); touch('emergency_contact'); }}
          onBlur={() => touch('emergency_contact')}
          placeholder="Emergency contact no."
          autoComplete="off"
          maxLength={20}
          {...aria('emergency_contact')}
        />
        {err('emergency_contact')}
      </div>
    </div>
  );
}
