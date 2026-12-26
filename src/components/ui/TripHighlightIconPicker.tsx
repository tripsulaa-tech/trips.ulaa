import SearchInput from './SearchInput';
import { useMemo, useRef, useState } from 'react';
import {
  
  Plus,
  
  CaretDown as ChevronDown,
} from '@phosphor-icons/react';
import {
  TRIP_HIGHLIGHT_ICONS, getTripHighlightIcon,
  suggestTripHighlightIcons, searchTripHighlightIcons,
} from '../../constants/tripHighlightIcons';
import { useCloseOnOutsideClick } from '../../hooks/useCloseOnOutsideClick';

interface TripHighlightIconPickerProps {
  /** Current icon value (library key, or legacy emoji). */
  value: string;
  onChange: (key: string) => void;
  /** Heading or description text used to auto-suggest matching icons (e.g. "Beaches" → palm tree, "24/7 on-ground support" → headset). */
  hintText: string;
  id?: string;
  /** Show only the chosen icon, for tight rows where the text beside it needs the width. */
  compact?: boolean;
}

/**
 * Dropdown icon picker shared by the "Why You'll Love This Trip" cards and
 * "Travel with Confidence" items in the admin trip editor. Shows icons
 * suggested from the heading/description text first (e.g. typing "Wild
 * Adventure" surfaces paw-print/compass/binoculars), plus a search box to
 * browse the full app icon library.
 */
export default function TripHighlightIconPicker({ value, onChange, hintText, id, compact = false }: TripHighlightIconPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useCloseOnOutsideClick(open, [containerRef], () => setOpen(false));

  const suggested = useMemo(() => suggestTripHighlightIcons(hintText, 8), [hintText]);
  const results = useMemo(() => (query ? searchTripHighlightIcons(query) : TRIP_HIGHLIGHT_ICONS), [query]);
  const currentMeta = getTripHighlightIcon(value);

  const pick = (key: string) => {
    onChange(key);
    setOpen(false);
    setQuery('');
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        id={id}
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={compact ? `Choose icon (${currentMeta ? currentMeta.label : value ? 'Custom' : 'none'})` : undefined}
        className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] flex items-center gap-2 rounded-md text-sm bg-white hover:border-primary/40 transition-colors ${compact ? 'w-11 h-11 justify-center border-2 border-primary/30' : 'sm:min-h-[36px] w-full justify-between border border-background-warm px-2.5 py-1.5'}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded-full bg-background-warm flex items-center justify-center flex-shrink-0" aria-hidden="true">
            {currentMeta
              ? <currentMeta.Icon size={13} className="text-primary" />
              : (value ? <span className="text-sm">{value}</span> : <Plus size={13} className="text-primary" />)}
          </span>
          {!compact && <span className="truncate text-dark-muted">{currentMeta ? currentMeta.label : (value ? 'Custom' : 'Choose icon')}</span>}
        </span>
        {!compact && <ChevronDown size={14} className="text-dark-muted flex-shrink-0" aria-hidden="true" />}
      </button>

      {open && (
        <div className="absolute z-20 mt-1 w-72 max-w-[90vw] bg-white border border-background-warm rounded-lg shadow-warm-lg p-3">
          <SearchInput
            value={query}
            onChange={e => setQuery(e.target.value)}
            onClear={() => setQuery('')}
            placeholder="Search icons…"
            aria-label="Search icons"
            flat
            autoFocus
            className="mb-2"
          />

          {!query && (
            <div className="mb-2">
              <p className="text-meta font-semibold text-dark-muted uppercase tracking-wide mb-1.5">
                Suggested{hintText ? ` for "${hintText}"` : ''}
              </p>
              <div className="grid grid-cols-6 gap-1.5">
                {suggested.map(meta => (
                  <button
                    key={meta.key}
                    type="button"
                    aria-label={meta.label}
                    aria-pressed={value === meta.key}
                    title={meta.label}
                    onClick={() => pick(meta.key)}
                    className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] w-9 h-9 rounded-md flex items-center justify-center transition-colors ${value === meta.key ? 'bg-primary/10 text-primary' : 'bg-background-warm text-dark-muted hover:bg-primary/10 hover:text-primary'}`}
                  >
                    <meta.Icon size={16} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="text-meta font-semibold text-dark-muted uppercase tracking-wide mb-1.5">
              {query ? 'Results' : 'All Icons'}
            </p>
            <div className="grid grid-cols-6 gap-1.5 max-h-48 overflow-y-auto app-scroll pr-1">
              {results.map(meta => (
                <button
                  key={meta.key}
                  type="button"
                  aria-label={meta.label}
                  aria-pressed={value === meta.key}
                  title={meta.label}
                  onClick={() => pick(meta.key)}
                  className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] w-9 h-9 rounded-md flex items-center justify-center transition-colors ${value === meta.key ? 'bg-primary/10 text-primary' : 'bg-background-warm text-dark-muted hover:bg-primary/10 hover:text-primary'}`}
                >
                  <meta.Icon size={16} aria-hidden="true" />
                </button>
              ))}
              {results.length === 0 && (
                <p className="col-span-6 text-xs text-dark-muted py-2">No icons match "{query}".</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
