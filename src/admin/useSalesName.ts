import { useEffect, useState } from 'react';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/useAuth';

/** The signed-in salesperson's name as set on the Salespeople page. Re-read
 *  when the tab regains focus, so a rename shows without signing out. */
export function useSalesName(): string | null {
  const { user, role } = useAuth();
  const [found, setFound] = useState<{ id: string; name: string | null } | null>(null);
  const id = role === 'sales' ? user?.id ?? null : null;

  useEffect(() => {
    if (!id) return;
    const load = () => {
      void supabase.rpc('my_sales_name').then(({ data, error }) => {
        if (!error) setFound({ id, name: data as string | null });
      });
    };
    load();
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, [id]);

  return id && found?.id === id ? found.name : null;
}
