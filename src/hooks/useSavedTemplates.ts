import { useEffect, useState } from 'react';
import { supabase } from '../services/supabase';

export interface SavedTemplate { id: string; title: string; body: string }

export const TEMPLATES_TABLE = 'sales_whatsapp_templates';

const fetchTemplates = () => supabase.from(TEMPLATES_TABLE).select('id, title, body').order('created_at');

export function useSavedTemplates() {
  const [templates, setTemplates] = useState<SavedTemplate[]>([]);
  const reload = async () => {
    const { data } = await fetchTemplates();
    if (data) setTemplates(data);
  };
  useEffect(() => {
    void fetchTemplates().then(({ data }) => { if (data) setTemplates(data); });
  }, []);
  return { templates, reload };
}
