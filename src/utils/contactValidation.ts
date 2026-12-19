import { validateFullName, validateCity, validateEmail, validatePhone, validateOptionalPhone, validateAge } from './formValidation';

// Validation for the six contact fields shared with the "Pack your bags"
// booking form (see components/ui/ContactFields.tsx).

export interface ContactValues {
  full_name: string;
  age: string;
  city: string;
  phone: string;
  email: string;
  emergency_contact: string;
}
export type ContactErrors = Partial<Record<keyof ContactValues, string>>;

/** Same rules, in the same order, as the booking form. Empty object means everything is fine. */
export function validateContact(v: ContactValues): ContactErrors {
  const errors: ContactErrors = {};
  const name = v.full_name.trim().length === 0 ? 'Full name is required' : validateFullName(v.full_name);
  if (name !== true) errors.full_name = name;
  const age = v.age.trim().length === 0 ? 'Age is required' : validateAge(v.age);
  if (age !== true) errors.age = age;
  const city = validateCity(v.city);
  if (city !== true) errors.city = city;
  const phone = v.phone.trim().length === 0 ? 'Phone number is required' : validatePhone(v.phone);
  if (phone !== true) errors.phone = phone;
  const email = validateEmail(v.email);
  if (email !== true) errors.email = email;
  const emergency = validateOptionalPhone(v.emergency_contact);
  if (emergency !== true) errors.emergency_contact = emergency;
  return errors;
}

const FIELD_ORDER: (keyof ContactValues)[] = ['full_name', 'age', 'city', 'phone', 'email', 'emergency_contact'];

/** Scrolls to and focuses the first field with an error, in the same top-to-bottom order as the fields. */
export function focusFirstContactError(root: ParentNode | null, errors: ContactErrors) {
  const first = FIELD_ORDER.find(k => errors[k]);
  if (!first || !root) return;
  window.setTimeout(() => {
    const el = root.querySelector<HTMLElement>(`[data-contact-field="${first}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.focus({ preventScroll: true });
  }, 60);
}
