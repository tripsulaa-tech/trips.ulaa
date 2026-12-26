import {
  Plus,
  Trash as Trash2,
  CaretUp as ChevronUp,
  CaretDown as ChevronDown,
  Warning as AlertTriangle,
} from '@phosphor-icons/react';
import { addBtn, cardIconAction } from './cardControls';
import type { ItineraryDay } from '../../types/types-index';
import MultiImageUploadField from './MultiImageUploadField';
import InlineEditText from './InlineEditText';
import TripHighlightIconPicker from './TripHighlightIconPicker';
import { EDITOR_INPUT_CLASS as inputClass } from '../../constants/formStyles';
import { STORAGE_BUCKET } from '../../constants/storage';
import { useReorder, moveItem } from './reorderUtils';
import { ReorderGrip } from './Reorder';

interface ItineraryEditorProps {
  value: ItineraryDay[];
  onChange: (days: ItineraryDay[]) => void;
  // Used to namespace uploaded photos in storage (trips/{tripSlug}/itinerary/day-N)
  // so folder names in Supabase Storage are readable instead of raw UUIDs.
  // Falls back to 'new-trip' for trips that haven't been saved/titled yet.
  tripSlug?: string;
}

// Minimum number of photos we ask admins to add per day. Not hard-enforced
// (a day can still be saved with fewer/no photos), just nudges the UI.
const MIN_RECOMMENDED_PHOTOS = 4;

// Shown under each day's photo uploader. Photos are shown as a center-cropped
// collage (4:3 card on mobile, 16:10 on desktop), so landscape 4:3 loses the
// least and the subject should sit near the middle.
const ITINERARY_PHOTO_HINT =
  '4:3, e.g. 1600×1200px.';

// A day's bullet points, reorderable (grip on desktop, arrows on touch) —
// its own component so each day gets its own drag state.
function DayBullets({ bullets, onChange }: { bullets: string[]; onChange: (next: string[]) => void }) {
  const drag = useReorder((from, to) => onChange(moveItem(bullets, from, to)));
  return (
    <ul className="space-y-2">
      {bullets.map((bullet, bi) => (
        <li
          key={bi}
          {...drag.itemProps(bi)}
          className={`flex items-center gap-2 bg-background-warm rounded-lg px-3 py-2 border border-transparent transition-all ${drag.itemClass(bi)}`}
        >
          <ReorderGrip drag={drag} index={bi} count={bullets.length} className="-ml-1" />
          <InlineEditText
            value={bullet}
            onSave={text => onChange(bullets.map((b, i) => (i === bi ? text : b)))}
            ariaLabel={`Edit bullet ${bi + 1}`}
          />
          {bullets.length > 1 && (
            <>
              <button type="button" onClick={() => drag.move(bi, bi - 1)} disabled={bi === 0} className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`} title="Move up" aria-label={`Move bullet ${bi + 1} up`}>
                <ChevronUp size={16} aria-hidden="true" />
              </button>
              <button type="button" onClick={() => drag.move(bi, bi + 1)} disabled={bi === bullets.length - 1} className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`} title="Move down" aria-label={`Move bullet ${bi + 1} down`}>
                <ChevronDown size={16} aria-hidden="true" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onChange(bullets.filter((_, i) => i !== bi))}
            className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`}
            title="Remove"
            aria-label={`Remove bullet: ${bullet}`}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function ItineraryEditor({ value, onChange, tripSlug }: ItineraryEditorProps) {
  const renumber = (days: ItineraryDay[]) => days.map((d, i) => ({ ...d, day: i + 1 }));

  const addDay = () => {
    onChange(renumber([{ day: 1, title: '', description: '' }, ...value]));
  };

  const updateDay = (index: number, patch: Partial<ItineraryDay>) => {
    onChange(value.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  };

  const removeDay = (index: number) => {
    onChange(renumber(value.filter((_, i) => i !== index)));
  };

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= value.length) return;
    const copy = [...value];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    onChange(renumber(copy));
  };

  // Drag a day's grip onto another day to reorder; days renumber automatically.
  const dayDrag = useReorder((from, to) => onChange(renumber(moveItem(value, from, to))));

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="block text-sm font-medium text-dark">Detailed Itinerary</label>
        <button
          type="button"
          onClick={addDay}
          className={`${addBtn} focus-visible:ring-2 focus-visible:ring-primary`}
        >
          <Plus size={14} aria-hidden="true" /> Add Day
        </button>
      </div>
      <p className="text-xs text-dark-muted mb-3">One card per day.</p>

      {value.length === 0 ? (
        <p className="text-body text-dark-muted bg-background-warm rounded-lg px-4 py-3">No days yet.</p>
      ) : (
        <div className="space-y-3">
          {value.map((day, index) => (
            <div key={index} {...dayDrag.itemProps(index)} className={`border border-background-warm rounded-lg p-4 space-y-2 transition-all ${dayDrag.itemClass(index)}`}>
              <div className="flex items-center justify-between mb-1">
                <span className="flex items-center gap-1 text-xs font-semibold text-dark-muted uppercase tracking-wide">
                  <ReorderGrip drag={dayDrag} index={index} count={value.length} className="-ml-1" />
                  Day {day.day}
                </span>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => move(index, -1)} disabled={index === 0} className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`} title="Move up" aria-label={`Move Day ${day.day} up`}>
                    <ChevronUp size={16} aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => move(index, 1)} disabled={index === value.length - 1} className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`} title="Move down" aria-label={`Move Day ${day.day} down`}>
                    <ChevronDown size={16} aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => removeDay(index)} className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`} title="Remove day" aria-label={`Remove Day ${day.day}${day.title ? `: ${day.title}` : ''}`}>
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="flex gap-2 items-start">
                <div className="w-32 flex-shrink-0">
                  <label className="block text-xs font-medium text-dark mb-1">Icon</label>
                  <TripHighlightIconPicker
                    value={day.icon || ''}
                    hintText={day.title}
                    onChange={key => updateDay(index, { icon: key })}
                  />
                </div>
                <div className="flex-1 space-y-2">
                  <div>
                    <label htmlFor={`itinerary-day-${index}-title`} className="block text-xs font-medium text-dark mb-1">Title</label>
                    <input
                      id={`itinerary-day-${index}-title`}
                      value={day.title}
                      onChange={e => updateDay(index, { title: e.target.value })}
                      placeholder="Day title, e.g. Shimla → Kaza"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
              <div>
                <label htmlFor={`itinerary-day-${index}-description`} className="block text-xs font-medium text-dark mb-1">Description</label>
                <textarea
                  id={`itinerary-day-${index}-description`}
                  value={day.description}
                  onChange={e => updateDay(index, { description: e.target.value })}
                  onPaste={e => {
                    const text = e.clipboardData.getData('text');
                    // Blank-line-separated paragraphs = the admin pasted a
                    // structured multi-paragraph day plan. Auto-split it into
                    // bullets instead of dumping it all into one paragraph.
                    const paragraphs = text.split(/\n\s*\n+/).map(p => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
                    if (paragraphs.length > 1) {
                      e.preventDefault();
                      updateDay(index, { bullets: [...(day.bullets || []), ...paragraphs] });
                    }
                  }}
                  placeholder="What happens on this day"
                  rows={2}
                  className={`${inputClass} resize-none`}
                />
                <p className="text-meta text-dark-muted mt-1">Blank line = new bullet.</p>
              </div>
              {!day.icon && (
                <p className="text-meta text-dark-muted">No icon set. The page shows "Day {day.day}".</p>
              )}

              {(day.bullets?.length || 0) > 0 && (
                <div>
                  <label className="block text-xs font-medium text-dark mb-1">Bullet Points</label>
                  <DayBullets bullets={day.bullets || []} onChange={next => updateDay(index, { bullets: next })} />
                </div>
              )}

              <div className="pt-1">
                <MultiImageUploadField
                  label={`Day ${day.day} Photos`}
                  value={day.images || []}
                  onChange={urls => updateDay(index, { images: urls })}
                  bucket={STORAGE_BUCKET}
                  pathPrefix={`trips/${tripSlug || 'new-trip'}/itinerary/day-${day.day}`}
                  hint={ITINERARY_PHOTO_HINT}
                  allowUrl
                />
                {(day.images?.length || 0) < MIN_RECOMMENDED_PHOTOS && (
                  <p className="flex items-center gap-1 text-xs text-warning-fg mt-1.5">
                    <AlertTriangle size={12} aria-hidden="true" />
                    Add {MIN_RECOMMENDED_PHOTOS}+ photos.
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
