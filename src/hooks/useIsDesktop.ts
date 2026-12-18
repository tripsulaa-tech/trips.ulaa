import { useEffect, useState } from 'react';

// Matches Tailwind's `lg` breakpoint: 1024px and wider is desktop.
const QUERY = '(min-width: 1024px)';

/** True on desktop-width screens. The Enquiry Details page keeps its original two-column layout there. */
export function useIsDesktop(): boolean {
  const [desktop, setDesktop] = useState(() => typeof window !== 'undefined' && window.matchMedia(QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const onChange = () => setDesktop(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return desktop;
}
