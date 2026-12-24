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
  // Results already fetched, so retyping or backspacing shows them instantly.
  const cache = useRef(new Map<string, { name: string; code: string }[]>());

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const items = matches.map(m => `${m.name} · ${m.code}`);

  const close = () => {
    window.clearTimeout(timer.current);
    latest.current += 1;
    setOpen(false);
  };

  const show = (found: { name: string; code: string }[]) => {
    setMatches(found);
    setIndex(-1);
    setOpen(found.length > 0);
  };

  const type = (raw: string) => {
    const next = raw.toUpperCase();
    onChange(next);
    window.clearTimeout(timer.current);
    const request = ++latest.current;
    const query = next.trim();
    if (query.length < 2) {
      setMatches([]);
      setOpen(false);
      return;
    }
    const known = cache.current.get(query);
    if (known) {
      show(known);
      return;
    }
    // Keep the names that still fit on screen while the database answers.
    show(matches.filter(m => ` ${m.name.toUpperCase()}`.includes(` ${query}`) || m.code.startsWith(query)));
    timer.current = window.setTimeout(async () => {
      const { data, error } = await supabase.rpc('search_referrers', { p_query: query });
      if (error) {
        // Most often the search_referrers migration hasn't been run on this database.
        console.warn('Referral suggestions failed:', error.message);
        return;
      }
      const found = (data ?? []) as { name: string; code: string }[];
      cache.current.set(query, found);
      if (request === latest.current) show(found);
    }, 100);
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
        onKeyDown={e => handleSuggestionKeyDown(e, items, open, index, setIndex, select, setOpen, true)}
        onBlur={close}
      />
      {open && <KeyboardNavSuggestionDropdown items={items} activeIndex={index} onSelect={select} />}
    </div>
  );
}
