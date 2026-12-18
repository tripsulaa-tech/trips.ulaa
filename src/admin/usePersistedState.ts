import { useEffect, useState } from 'react';

/** useState that is remembered for this browser tab (sessionStorage), so a page keeps its filters,
 *  page number and tab when you switch tabs, open a customer and come back, or reload. */
export function usePersistedState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.sessionStorage.getItem(key);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      window.sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable: the page still works, it just forgets */
    }
  }, [key, value]);
  return [value, setValue] as const;
}
