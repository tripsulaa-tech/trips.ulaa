import { TextAa, TextAlignLeft, Sparkle } from '@phosphor-icons/react';
import ImageUploadField from '../../components/ui/ImageUploadField';
import type { AboutContent } from '../../types/types-index';
import { inputClass, iconLabelClass, previewLabelClass, previewBoxClass } from './shared';
import { STORAGE_BUCKET } from '../../constants/storage';

export default function OurStorySection({
  content,
  setStory,
  sectionRef,
}: {
  content: AboutContent['our_story'];
  setStory: (field: keyof AboutContent['our_story'], value: string) => void;
  sectionRef: (el: HTMLDivElement | null) => void;
}) {
  return (
    <div ref={sectionRef} data-section={2} className="scroll-mt-4 space-y-4">
      <div className="pb-3 border-b border-background-warm">
        <h2 className="font-display text-lg font-bold text-dark">2 · Our Story</h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="about-story-sub-heading" className={iconLabelClass}>
            <Sparkle size={14} className="text-primary" aria-hidden="true" />
            Eyebrow Text
          </label>
          <input
            id="about-story-sub-heading"
            value={content.sub_heading}
            onChange={e => setStory('sub_heading', e.target.value)}
            className={inputClass}
            placeholder="How It Began"
          />
        </div>
        <div>
          <label htmlFor="about-story-heading" className={iconLabelClass}>
            <TextAa size={14} className="text-primary" aria-hidden="true" />
            Main Heading
          </label>
          <textarea
            id="about-story-heading"
            value={content.heading}
            onChange={e => setStory('heading', e.target.value)}
            rows={1}
            className={`${inputClass} resize-none [field-sizing:content]`}
          />
        </div>
        <div>
          <label htmlFor="about-story-description" className={iconLabelClass}>
            <TextAlignLeft size={14} className="text-primary" aria-hidden="true" />
            Description
          </label>
          <textarea
            id="about-story-description"
            value={content.description}
            onChange={e => setStory('description', e.target.value)}
            rows={4}
            className={`${inputClass} resize-none`}
          />
        </div>
      </div>

      {/* Live preview of the heading block */}
      <div>
        <p className={previewLabelClass}>Live preview</p>
        <div className={previewBoxClass}>
          <span className="font-script text-primary">{content.sub_heading || 'How It Began'}</span>
          <span className="script-title font-display font-bold text-dark ">{content.heading || 'Our Story'}</span>
        </div>
      </div>

      <ImageUploadField
        label="Story Image"
        value={content.image}
        onChange={url => setStory('image', url)}
        bucket={STORAGE_BUCKET}
        pathPrefix="about/story"
        hint="Wide, min 1000×880px."
        allowUrl
      />
    </div>
  );
}
