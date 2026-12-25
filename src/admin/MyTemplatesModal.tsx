import { useEffect, useRef, useState } from 'react';
import Button from '../components/ui/Button';
import Select from '../components/ui/Select';
import { Chip } from './enquiries/AdminEnquiryFilterPanel';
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
  const [caret, setCaret] = useState(0);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  // The word being typed before the cursor: "{pr" or "pri" both suggest {price}.
  const typed = /(\{[a-z_]*|\b[a-z_]{3,})$/i.exec(body.slice(0, caret))?.[0] ?? '';
  const word = typed.replace('{', '').toLowerCase();
  const suggestions = typed ? TEMPLATE_FIELDS.filter(f => f.startsWith(word)) : [];
  const insert = (name: string, replace = '') => {
    const at = Math.min(caret, body.length);
    const before = body.slice(0, at - replace.length);
    setBody(`${before}{${name}}${body.slice(at)}`);
    const next = before.length + name.length + 2;
    setCaret(next);
    requestAnimationFrame(() => { boxRef.current?.focus(); boxRef.current?.setSelectionRange(next, next); });
  };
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
  const field = 'w-full rounded-md border border-background-warm bg-background-warm/50 px-3 py-2 text-base sm:text-sm text-dark focus:outline-none focus:border-primary';

  return (
    <div className="bg-white rounded-lg shadow-card border border-background-warm p-4 sm:p-6 max-w-2xl">
      <h2 className="font-display text-lg font-bold text-dark mb-3">Team WhatsApp templates</h2>
      {templates.length === 0 && <p className="text-sm text-dark-muted">No saved templates yet. Add the first one below.</p>}
      {trips.length > 0 && (
        <div className="mb-3">
          <p className="mb-1 text-xs text-dark-muted">Preview with trip (sample name: {SAMPLE_NAME})</p>
          <Select<string> size="sm" title="Trip" value={trip?.id ?? ''} onChange={setTripId} options={trips.map(t => ({ value: t.id, label: t.title }))} />
        </div>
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
              <Chip key={b.label} selected={openId === b.label} onClick={() => toggle(b.label)}>{b.label}</Chip>
            ))}
          </div>
          {whatsAppTemplates(trip, SAMPLE_NAME).filter(b => b.label === openId).map(b => (
            <div key={b.label} className="mt-2"><Preview text={b.text} /></div>
          ))}
        </>
      )}
      <div className="mt-4 space-y-2">
        <input className={field} value={title} maxLength={40} onChange={e => setTitle(e.target.value)} placeholder="Template name, e.g. Follow up" aria-label="Template name" />
        <textarea ref={boxRef} className={field} value={body} maxLength={2000} rows={7} placeholder="Hi {name} ma'am, ..." aria-label="Message"
          onChange={e => { setBody(e.target.value); setCaret(e.target.selectionStart); }} onSelect={e => setCaret(e.currentTarget.selectionStart)} />
        {suggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Suggestions">
            <span className="text-xs text-dark-muted">Insert:</span>
            {suggestions.map(f => <Chip key={f} selected onClick={() => insert(f, typed)}>{`{${f}}`}</Chip>)}
          </div>
        )}
        {body.trim() && (
          <>
            <p className="text-xs font-semibold text-dark-muted">Preview</p>
            <Preview text={fill(body)} />
          </>
        )}
        <p className="text-xs text-dark-muted">Tap to add details that fill in by themselves. Everyone in the team sees these. Please don’t mention how many seats are booked.</p>
        <div className="flex flex-wrap gap-1.5">
          {TEMPLATE_FIELDS.map(f => (
            <Chip key={f} selected={false} onClick={() => insert(f)}>{`{${f}}`}</Chip>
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
