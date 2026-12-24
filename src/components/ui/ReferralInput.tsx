import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../services/supabase';
import KeyboardNavSuggestionDropdown from './KeyboardNavSuggestionDropdown';
import { handleSuggestionKeyDown } from './suggestionKeyNav';

interface ReferralInputProps {
  id: string;
  value: string;
  onChange: (code: string) => void;
  className: string;
}

/** Referral code field that suggests salespeople by name while typing. */
export default function ReferralInput({ id, value, onChange, className }: ReferralInputProps) {
  const [matches, setMatches] = useState<{ name: string; code: string }[]>([]);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(-1);
  const timer = useRef<number | undefined>(undefined);
  // Only the latest search may show its results.
  const latest = useRef(0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const items = matches.map(m => `${m.name} · ${m.code}`);

  const close = () => {
    window.clearTimeout(timer.current);
    latest.current += 1;
    setOpen(false);
  };

  const type = (raw: string) => {
    const next = raw.toUpperCase();
    onChange(next);
    close();
    if (next.trim().length < 2) return;
    const request = latest.current;
    timer.current = window.setTimeout(async () => {
      const { data, error } = await supabase.rpc('search_referrers', { p_query: next.trim() });
      if (request !== latest.current) return;
      if (error) {
        // Most often the search_referrers migration hasn't been run on this database.
        console.warn('Referral suggestions failed:', error.message);
        return;
      }
      const found = (data ?? []) as { name: string; code: string }[];
      setMatches(found);
      setIndex(-1);
      setOpen(found.length > 0);
    }, 250);
  };

  const select = (item: string) => {
    const match = matches[items.indexOf(item)];
    if (match) onChange(match.code);
    close();
  };

  return (
    <div className="relative">
      <input
        id={id}
        className={className}
        value={value}
        maxLength={24}
        autoComplete="off"
        placeholder="Code or salesperson name"
        onChange={e => type(e.target.value)}
        onKeyDown={e => handleSuggestionKeyDown(e, items, open, index, setIndex, select, setOpen)}
        onBlur={close}
      />
      {open && <KeyboardNavSuggestionDropdown items={items} activeIndex={index} onSelect={select} />}
    </div>
  );
}
