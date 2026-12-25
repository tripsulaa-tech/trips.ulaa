import {
  Plus,
  Trash as Trash2,
} from '@phosphor-icons/react';
import ImageUploadField from '../../components/ui/ImageUploadField';
import { COVER_IMAGE_TARGET_SIZE_BYTES } from '../../services/api';
import type { FounderContent, AboutFounderSocialLink } from '../../types/types-index';
import { FORM_INPUT_CLASS as inputClass } from '../../constants/formStyles';
import { labelClass } from '../about-sections/shared';
import { STORAGE_BUCKET } from '../../constants/storage';

export default function FounderSection({
  content,
  setContent,
  sectionRef,
}: {
  content: FounderContent;
  setContent: React.Dispatch<React.SetStateAction<FounderContent>>;
  sectionRef: (el: HTMLDivElement | null) => void;
}) {
  const setFounder = (field: keyof FounderContent, value: unknown) =>
    setContent(p => ({ ...p, [field]: value }));

  const updateSocial = (i: number, field: keyof AboutFounderSocialLink, value: string) => {
    const links: AboutFounderSocialLink[] = content.social_links.map(
      (l: AboutFounderSocialLink, idx: number) => (idx === i ? { ...l, [field]: value } : l),
    );
    setFounder('social_links', links);
  };
  const addSocial = () =>
    setFounder('social_links', [...content.social_links, { platform: '', url: '' }]);
  const removeSocial = (i: number) =>
    setFounder('social_links', content.social_links.filter((_: unknown, idx: number) => idx !== i));

  return (
    <div ref={sectionRef} data-section={5} className="scroll-mt-4 space-y-4">
      <h2 className="font-display text-lg font-bold text-dark pb-3 border-b border-background-warm">Meet the Founder</h2>
      <p className="text-xs text-dark-muted -mt-2">
        One source for the About, Home and Upcoming Trips pages. Edit once to update all.
      </p>
      <ImageUploadField
        label="Founder Photo"
        value={content.photo}
        onChange={url => setFounder('photo', url)}
        bucket={STORAGE_BUCKET}
        pathPrefix="founder"
        maxSizeBytes={COVER_IMAGE_TARGET_SIZE_BYTES}
        hint="Square, min 600×600px, face centered."
        allowUrl
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="founder-name" className={labelClass}>Name</label>
          <input
            id="founder-name"
            value={content.name}
            onChange={e => setFounder('name', e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="founder-designation" className={labelClass}>Designation</label>
          <input
            id="founder-designation"
            value={content.designation}
            onChange={e => setFounder('designation', e.target.value)}
            className={inputClass}
            placeholder="Founder & CEO, Ulaa"
          />
        </div>
      </div>
      <div>
        <label htmlFor="founder-description" className={labelClass}>About / Description</label>
        <textarea
          id="founder-description"
          value={content.description}
          onChange={e => setFounder('description', e.target.value)}
          rows={4}
          className={`${inputClass} resize-none`}
        />
      </div>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className={`${labelClass} mb-0`}>Social Links</label>
          <button
            type="button"
            onClick={addSocial}
            className="flex items-center gap-1 text-xs font-medium text-primary border border-primary rounded-md px-2.5 py-1.5 hover:bg-primary/5 transition-colors min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
          >
            <Plus size={13} aria-hidden="true" /> Add Link
          </button>
        </div>
        <p className="text-xs text-dark-muted -mt-1">
          Use a full URL, or just a username (e.g. "justjini_") for Instagram, LinkedIn, Facebook, X, YouTube, TikTok and Pinterest. WhatsApp: number with country code (e.g. "919876543210"). Mail: email address.
        </p>
        {content.social_links.map((link: AboutFounderSocialLink, i: number) => (
          <div key={i} className="rounded-lg border border-background-warm p-3 space-y-2">
            {/* Stacked on phones (each field gets full width to type a long
                URL comfortably) and a single row from sm upward, where
                there's enough space for platform + URL + delete side by
                side without cramping either field. */}
            <div className="flex items-center justify-between gap-2 sm:hidden">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary text-white text-2xs font-bold flex-shrink-0">
                {i + 1}
              </span>
              <button
                type="button"
                onClick={() => removeSocial(i)}
                aria-label={`Remove ${link.platform || `social link ${i + 1}`}`}
                className="p-1.5 rounded-full text-primary hover:text-primary-dark hover:bg-primary/5 transition-colors flex-shrink-0 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
              <div className="w-full sm:w-36 flex-shrink-0">
                <label htmlFor={`founder-social-platform-${i}`} className="block sm:sr-only text-2xs font-medium text-dark-muted mb-1 sm:mb-0">Platform</label>
                <input
                  id={`founder-social-platform-${i}`}
                  value={link.platform}
                  onChange={e => updateSocial(i, 'platform', e.target.value)}
                  className={inputClass}
                  placeholder="Instagram"
                />
              </div>
              <div className="flex-1 min-w-0 w-full">
                <label htmlFor={`founder-social-url-${i}`} className="block sm:sr-only text-2xs font-medium text-dark-muted mb-1 sm:mb-0">{link.platform || `Social link ${i + 1}`} URL or username</label>
                <input
                  id={`founder-social-url-${i}`}
                  value={link.url}
                  onChange={e => updateSocial(i, 'url', e.target.value)}
                  className={inputClass}
                  placeholder="justjini_ or https://instagram.com/justjini_"
                />
              </div>
              <button
                type="button"
                onClick={() => removeSocial(i)}
                aria-label={`Remove ${link.platform || `social link ${i + 1}`}`}
                className="hidden sm:inline-flex p-1.5 rounded-full text-primary hover:text-primary-dark hover:bg-primary/5 transition-colors flex-shrink-0 min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 min-w-[44px] sm:min-w-[36px]"
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
