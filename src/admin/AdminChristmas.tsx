import { useState } from 'react';
import AdminLayout from './AdminLayout';
import { useToast } from '../components/ui/useToast';
import { upsertSiteContent } from '../services/api/siteContent';
import { applyChristmasMode, CHRISTMAS_KEY, isChristmasSeason, useChristmasMode, type ChristmasMode } from '../hooks/useChristmas';

const OPTIONS: { value: ChristmasMode; label: string; help: string }[] = [
  { value: 'on', label: 'On', help: 'Christmas theme shows now, until you change it.' },
  { value: 'off', label: 'Off', help: 'Your normal theme.' },
  { value: 'auto', label: 'Automatic', help: 'Christmas from 1 December to 6 January, normal the rest of the year.' },
];

export default function AdminChristmas() {
  const mode = useChristmasMode();
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  const save = async (next: ChristmasMode) => {
    setSaving(true);
    try {
      await upsertSiteContent(CHRISTMAS_KEY, { mode: next });
      applyChristmasMode(next);
      toast.success('Christmas theme saved.');
    } catch {
      toast.error('Could not save. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const live = mode === 'on' || (mode === 'auto' && isChristmasSeason());

  return (
    <AdminLayout title="Christmas Theme">
      <div className="max-w-xl space-y-4">
        <h1 className="font-display text-2xl text-dark">Christmas theme</h1>
        <p className="text-sm text-dark-muted">The public website is showing the {live ? 'Christmas' : 'normal'} theme.</p>
        {OPTIONS.map(o => (
          <button key={o.value} type="button" disabled={saving} aria-pressed={mode === o.value} onClick={() => save(o.value)}
            className={`block w-full rounded-lg border-2 p-4 text-left disabled:opacity-60 ${mode === o.value ? 'border-primary bg-white' : 'border-background-warm bg-white/60'} min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1`}>
            <span className="block font-semibold text-dark">{o.label}</span>
            <span className="block text-sm text-dark-muted">{o.help}</span>
          </button>
        ))}
      </div>
    </AdminLayout>
  );
}
