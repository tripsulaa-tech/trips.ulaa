import { useEffect, useState } from 'react';

// Matches Tailwind's `sm` breakpoint: anything narrower than 640px is a phone.
const QUERY = '(max-width: 639px)';

/** True on phone-width screens. Used to switch dropdowns and menus to a bottom sheet there. */
export function useIsPhone(): boolean {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const onChange = () => setPhone(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return phone;
}
