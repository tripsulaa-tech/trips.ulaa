import {
  Plus,
  Trash as Trash2,
  Sparkle,
  TextAa,
  TextAlignLeft,
} from '@phosphor-icons/react';
import TripHighlightIconPicker from '../../components/ui/TripHighlightIconPicker';
import type { AboutContent, AboutHaveYouEverItem, AboutWelcomeItem } from '../../types/types-index';
import {
  inputClass,
  labelClass,
  iconLabelClass,
  previewLabelClass,
  previewBoxClass,
  itemCardClass,
  itemCardHeaderClass,
  itemNumberBadgeClass,
} from './shared';
import { useReorder, moveItem } from '../../components/ui/reorderUtils';
import { ReorderGrip, ReorderArrows } from '../../components/ui/Reorder';
import { addBtn, cardIconAction } from '../../components/ui/cardControls';

export default function JourneyIntroSection({
  content,
  setJourneyIntro,
  setHYE,
  updateHYEItem,
  addHYEItem,
  removeHYEItem,
  setWTU,
  updateWTUItem,
  addWTUItem,
  removeWTUItem,
  sectionRef,
}: {
  content: AboutContent['journey_intro'];
  setJourneyIntro: (field: 'sub_heading' | 'heading' | 'description', value: string) => void;
  setHYE: (field: string, value: unknown) => void;
  updateHYEItem: (i: number, field: keyof AboutHaveYouEverItem, value: string) => void;
  addHYEItem: () => void;
  removeHYEItem: (i: number) => void;
  setWTU: (field: string, value: unknown) => void;
  updateWTUItem: (i: number, field: keyof AboutWelcomeItem, value: string) => void;
  addWTUItem: () => void;
  removeWTUItem: (i: number) => void;
  sectionRef: (el: HTMLDivElement | null) => void;
}) {
  // Drag an item's grip (desktop) or use its arrows to change the order on the About page.
  const hyeDrag = useReorder((from, to) => setHYE('items', moveItem(content.have_you_ever.items, from, to)));
  const wtuDrag = useReorder((from, to) => setWTU('items', moveItem(content.welcome_to_ulaa.items, from, to)));
  return (
    <div ref={sectionRef} data-section={3} className="scroll-mt-4 space-y-4">
      <div className="pb-3 border-b border-background-warm">
        <h2 className="font-display text-lg font-bold text-dark">3 · To Unforgettable Journeys</h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="about-journey-intro-sub-heading" className={iconLabelClass}>
            <Sparkle size={14} className="text-primary" aria-hidden="true" />
            Eyebrow Text
          </label>
          <input
            id="about-journey-intro-sub-heading"
            value={content.sub_heading}
            onChange={e => setJourneyIntro('sub_heading', e.target.value)}
            className={inputClass}
            placeholder="From Worries"
          />
        </div>
        <div>
          <label htmlFor="about-journey-intro-heading" className={iconLabelClass}>
            <TextAa size={14} className="text-primary" aria-hidden="true" />
            Main Heading
          </label>
          <input
            id="about-journey-intro-heading"
            value={content.heading}
            onChange={e => setJourneyIntro('heading', e.target.value)}
            className={inputClass}
            placeholder="To Unforgettable Journeys"
          />
        </div>
      </div>
      <div>
        <label htmlFor="about-journey-intro-description" className={iconLabelClass}>
          <TextAlignLeft size={14} className="text-primary" aria-hidden="true" />
          Description
        </label>
        <textarea
          id="about-journey-intro-description"
          value={content.description}
          onChange={e => setJourneyIntro('description', e.target.value)}
          rows={2}
          className={`${inputClass} resize-none`}
          placeholder="We turn your travel worries into beautiful experiences."
        />
      </div>

      {/* Live preview of the heading block above the split panel */}
      <div>
        <p className={previewLabelClass}>Live preview</p>
        <div className={previewBoxClass}>
          <span className="font-script text-primary">{content.sub_heading || 'From Worries'}</span>
          <span className="script-title font-display font-bold text-dark ">{content.heading || 'To Unforgettable Journeys'}</span>
          {content.description && (
            <span className="text-sm text-dark-muted max-w-md leading-relaxed">{content.description}</span>
          )}
        </div>
      </div>

      {/* Have You Ever... (nested) */}
      <div className="border-t border-background-warm pt-4 space-y-3">
        <h3 className="font-display text-sm font-bold text-dark uppercase tracking-wide">
          Have You Ever…
        </h3>
        <div>
          <label htmlFor="about-hye-heading" className={labelClass}>Main Heading</label>
          <textarea
            id="about-hye-heading"
            value={content.have_you_ever.heading}
            onChange={e => setHYE('heading', e.target.value)}
            rows={1}
            className={`${inputClass} resize-none [field-sizing:content]`}
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className={`${labelClass} mb-0`}>Items</label>
            {content.have_you_ever.items.length < 8 && (
              <button
                type="button"
                onClick={addHYEItem}
                className={`${addBtn} focus-visible:ring-2 focus-visible:ring-primary`}
              >
                <Plus size={13} aria-hidden="true" /> Add Item
              </button>
            )}
          </div>
          {content.have_you_ever.items.map((item: AboutHaveYouEverItem, i: number) => (
            <div key={i} {...hyeDrag.itemProps(i)} className={`${itemCardClass} transition-all ${hyeDrag.itemClass(i)}`}>
              <div className={itemCardHeaderClass}>
                <ReorderGrip drag={hyeDrag} index={i} count={content.have_you_ever.items.length} />
                <span className={itemNumberBadgeClass}>{i + 1}</span>
                <span className="text-sm font-semibold text-dark truncate flex-1 min-w-0">
                  {item.text || `Item ${i + 1}`}
                </span>
                <ReorderArrows drag={hyeDrag} index={i} count={content.have_you_ever.items.length} />
                <button
                  type="button"
                  onClick={() => removeHYEItem(i)}
                  className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`}
                  aria-label={`Remove ${item.text || `item ${i + 1}`}`}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
              <div className="p-3 flex items-center gap-2">
                <div className="flex-shrink-0">
                  <TripHighlightIconPicker
                    compact
                    value={item.icon ?? ''}
                    onChange={key => updateHYEItem(i, 'icon', key)}
                    hintText={item.text}
                  />
                </div>
                <label htmlFor={`about-hye-item-${i}`} className="sr-only">Have You Ever item {i + 1}</label>
                <input
                  id={`about-hye-item-${i}`}
                  value={item.text}
                  onChange={e => updateHYEItem(i, 'text', e.target.value)}
                  className={`${inputClass} flex-1 min-w-0`}
                  placeholder={`Item ${i + 1}`}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Welcome to Ulaa (nested) */}
      <div className="border-t border-background-warm pt-4 space-y-3">
        <h3 className="font-display text-sm font-bold text-dark uppercase tracking-wide">
          Welcome to Ulaa
        </h3>
        <div>
          <label htmlFor="about-wtu-heading" className={labelClass}>Main Heading</label>
          <textarea
            id="about-wtu-heading"
            value={content.welcome_to_ulaa.heading}
            onChange={e => setWTU('heading', e.target.value)}
            rows={1}
            className={`${inputClass} resize-none [field-sizing:content]`}
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className={`${labelClass} mb-0`}>Feature Items</label>
            {content.welcome_to_ulaa.items.length < 8 && (
              <button
                type="button"
                onClick={addWTUItem}
                className={`${addBtn} focus-visible:ring-2 focus-visible:ring-primary`}
              >
                <Plus size={13} aria-hidden="true" /> Add Item
              </button>
            )}
          </div>
          {content.welcome_to_ulaa.items.map((item: AboutWelcomeItem, i: number) => (
            <div key={i} {...wtuDrag.itemProps(i)} className={`${itemCardClass} transition-all ${wtuDrag.itemClass(i)}`}>
              <div className={itemCardHeaderClass}>
                <ReorderGrip drag={wtuDrag} index={i} count={content.welcome_to_ulaa.items.length} />
                <span className={itemNumberBadgeClass}>{i + 1}</span>
                <span className="text-sm font-semibold text-dark truncate flex-1 min-w-0">
                  {item.title || `Item ${i + 1}`}
                </span>
                <ReorderArrows drag={wtuDrag} index={i} count={content.welcome_to_ulaa.items.length} />
                <button
                  type="button"
                  onClick={() => removeWTUItem(i)}
                  className={`${cardIconAction} focus-visible:ring-2 focus-visible:ring-primary`}
                  aria-label={`Remove ${item.title || `item ${i + 1}`}`}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
              <div className="p-3 flex items-center gap-2">
                <div className="flex-shrink-0">
                  <TripHighlightIconPicker
                    compact
                    value={item.icon ?? ''}
                    onChange={key => updateWTUItem(i, 'icon', key)}
                    hintText={item.title}
                  />
                </div>
                <label htmlFor={`about-wtu-item-${i}`} className="sr-only">Welcome to Ulaa item {i + 1}</label>
                <input
                  id={`about-wtu-item-${i}`}
                  value={item.title}
                  onChange={e => updateWTUItem(i, 'title', e.target.value)}
                  className={`${inputClass} flex-1 min-w-0`}
                  placeholder={`Item ${i + 1}`}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
