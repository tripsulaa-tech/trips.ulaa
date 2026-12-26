import { Sparkle, TextAa, TextAlignLeft } from '@phosphor-icons/react';
import MultiImageUploadField from '../../components/ui/MultiImageUploadField';
import type { AboutContent } from '../../types/types-index';
import { inputClass, iconLabelClass, previewLabelClass, previewBoxClass } from './shared';
import { STORAGE_BUCKET } from '../../constants/storage';

export default function CommunitySection({
  content,
  setCommunity,
  sectionRef,
}: {
  content: AboutContent['community'];
  setCommunity: (field: string, value: unknown) => void;
  sectionRef: (el: HTMLDivElement | null) => void;
}) {
  return (
    <div ref={sectionRef} data-section={5} className="scroll-mt-4 space-y-4">
      <div className="pb-3 border-b border-background-warm">
        <h2 className="font-display text-lg font-bold text-dark">5 · Our Community</h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="about-community-sub-heading" className={iconLabelClass}>
            <Sparkle size={14} className="text-primary" aria-hidden="true" />
            Eyebrow Text
          </label>
          <input
            id="about-community-sub-heading"
            value={content.sub_heading}
            onChange={e => setCommunity('sub_heading', e.target.value)}
            className={`${inputClass}`}
            placeholder="Together We Thrive"
          />
        </div>
        <div>
          <label htmlFor="about-community-heading" className={iconLabelClass}>
            <TextAa size={14} className="text-primary" aria-hidden="true" />
            Main Heading
          </label>
          <textarea
            id="about-community-heading"
            value={content.heading}
            onChange={e => setCommunity('heading', e.target.value)}
            rows={1}
            className={`${inputClass} resize-none [field-sizing:content]`}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="about-community-subheading" className={iconLabelClass}>
            <TextAlignLeft size={14} className="text-primary" aria-hidden="true" />
            Supporting Text
          </label>
          <textarea
            id="about-community-subheading"
            value={content.subheading}
            onChange={e => setCommunity('subheading', e.target.value)}
            rows={2}
            className={`${inputClass} resize-none`}
          />
        </div>
      </div>

      {/* Live preview of the heading block */}
      <div>
        <p className={previewLabelClass}>Live preview</p>
        <div className={previewBoxClass}>
          <span className="font-script text-primary">{content.sub_heading || 'Together We Thrive'}</span>
          <span className="script-title font-display font-bold text-dark ">{content.heading || 'Our Community'}</span>
          {content.subheading && (
            <span className="text-sm text-dark-muted max-w-md leading-relaxed">{content.subheading}</span>
          )}
        </div>
      </div>

      <MultiImageUploadField
        label="Community Photos"
        value={content.photos}
        onChange={photos => setCommunity('photos', photos)}
        bucket={STORAGE_BUCKET}
        pathPrefix="about/community"
        hint="Square, min 600px."
        allowUrl
      />
    </div>
  );
}
