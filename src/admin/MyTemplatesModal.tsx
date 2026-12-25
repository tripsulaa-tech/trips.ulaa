import { useEffect, useState } from 'react';
import Button from '../components/ui/Button';
import { supabase } from '../services/supabase';
import { TEMPLATE_FIELDS, fillTemplate, whatsAppTemplates } from '../utils/whatsappTemplates';
import type { UpcomingTrip } from '../types/types-index';

export interface SavedTemplate { id: string; title: string; body: string }

const TABLE = 'sales_whatsapp_templates';

export function useSavedTemplates() {
  const [templates, setTemplates] = useState<SavedTemplate[]>([]);
  const reload = async () => {
    const { data } = await supabase.from(TABLE).select('id, title, body').order('created_at');
    if (data) setTemplates(data);
  };
  useEffect(() => { void reload(); }, []);
  return { templates, reload };
}

const SAMPLE_NAME = 'Priya';

function Preview({ text }: { text: string }) {
  return <p className="whitespace-pre-wrap break-words rounded-lg bg-success-bg border border-success-border px-3 py-2 text-sm text-dark">{text}</p>;
}

export default function TeamTemplatesPanel({ templates, reload, trips }: {
  trips: UpcomingTrip[]; templates: SavedTemplate[]; reload: () => Promise<void>;
}) {
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [tripId, setTripId] = useState('');
  const trip = trips.find(t => t.id === tripId) ?? trips[0];
  const fill = (text: string) => fillTemplate(text, trip, SAMPLE_NAME, trip?.title ?? 'your trip');
  const toggle = (id: string) => setOpenId(current => (current === id ? null : id));
  const clear = () => { setEditId(null); setTitle(''); setBody(''); setError(''); };

  const run = async (action: PromiseLike<{ error: unknown }>, done: () => void) => {
    setBusy(true);
    const { error: failed } = await action;
    setBusy(false);
    if (failed) { setError('Could not save. Please try again.'); return; }
    done();
    await reload();
  };
  const save = () => {
    const row = { title: title.trim(), body: body.trim() };
    if (!row.title || !row.body) { setError('Add a name and a message.'); return; }
    void run(editId ? supabase.from(TABLE).update(row).eq('id', editId) : supabase.from(TABLE).insert(row), clear);
  };
  const field = 'w-full rounded-md border border-background-warm bg-white px-3 py-2 text-sm text-dark';

  return (
    <div className="bg-white rounded-lg shadow-card border border-background-warm p-4 sm:p-6 max-w-2xl">
      <h2 className="font-display text-lg font-bold text-dark mb-3">Team WhatsApp templates</h2>
      {templates.length === 0 && <p className="text-sm text-dark-muted">No saved templates yet. Add the first one below.</p>}
      {trips.length > 0 && (
        <label className="mb-3 block text-xs text-dark-muted">
          Preview with trip (sample name: {SAMPLE_NAME})
          <select className="mt-1 w-full rounded-md border border-background-warm bg-white px-3 py-2 text-sm text-dark" value={trip?.id ?? ''} onChange={e => setTripId(e.target.value)}>
            {trips.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
        </label>
      )}
      <ul className="space-y-2">
        {templates.map(t => (
          <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background-warm/60 px-3 py-2">
            <span className="min-w-0 truncate text-sm font-semibold text-dark">{t.title}</span>
            <span className="flex shrink-0 gap-1">
              <Button variant="ghost" size="sm" aria-expanded={openId === t.id} onClick={() => toggle(t.id)}>{openId === t.id ? 'Hide' : 'Preview'}</Button>
              <Button variant="ghost" size="sm" onClick={() => { setEditId(t.id); setTitle(t.title); setBody(t.body); setError(''); }}>Edit</Button>
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => {
                if (deleteId !== t.id) { setDeleteId(t.id); return; }
                void run(supabase.from(TABLE).delete().eq('id', t.id), () => { setDeleteId(null); if (editId === t.id) clear(); });
              }}>{deleteId === t.id ? 'Confirm delete' : 'Delete'}</Button>
            </span>
            {openId === t.id && <div className="w-full"><Preview text={fill(t.body)} /></div>}
          </li>
        ))}
      </ul>
      {trip && (
        <>
          <h3 className="mt-4 mb-2 text-sm font-bold text-dark">Built-in messages</h3>
          <div className="flex flex-wrap gap-1.5">
            {whatsAppTemplates(trip, SAMPLE_NAME).map(b => (
              <Button key={b.label} variant="outline" size="sm" aria-expanded={openId === b.label} onClick={() => toggle(b.label)}>{b.label}</Button>
            ))}
          </div>
          {whatsAppTemplates(trip, SAMPLE_NAME).filter(b => b.label === openId).map(b => (
            <div key={b.label} className="mt-2"><Preview text={b.text} /></div>
          ))}
        </>
      )}
      <div className="mt-4 space-y-2">
        <input className={field} value={title} maxLength={40} onChange={e => setTitle(e.target.value)} placeholder="Template name, e.g. Follow up" aria-label="Template name" />
        <textarea className={field} value={body} maxLength={2000} rows={7} onChange={e => setBody(e.target.value)} placeholder="Hi {name} ma'am, ..." aria-label="Message" />
        {body.trim() && (
          <>
            <p className="text-xs font-semibold text-dark-muted">Preview</p>
            <Preview text={fill(body)} />
          </>
        )}
        <p className="text-xs text-dark-muted">Tap to add details that fill in by themselves. Everyone in the team sees these. Please don’t mention how many seats are booked.</p>
        <div className="flex flex-wrap gap-1.5">
          {TEMPLATE_FIELDS.map(f => (
            <button key={f} type="button" className="rounded-md border border-background-warm px-2 py-1 text-xs text-primary" onClick={() => setBody(b => `${b}{${f}}`)}>{`{${f}}`}</button>
          ))}
        </div>
        {error && <p role="alert" className="text-sm text-danger-fg">{error}</p>}
        <div className="flex gap-2">
          <Button size="sm" disabled={busy} onClick={save}>{editId ? 'Save changes' : 'Save template'}</Button>
          {editId && <Button variant="ghost" size="sm" onClick={clear}>Cancel</Button>}
        </div>
      </div>
    </div>
  );
}
