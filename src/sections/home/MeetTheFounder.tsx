import { useLiveRefresh, PUBLIC_LIVE } from '../../hooks/useLiveRefresh';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { getSiteContent } from '../../services/api';
import { DEFAULT_FOUNDER, mergeFounderWithDefaults } from '../../constants/founder';
import { getSocialIcon, getSocialHref } from '../../utils/socialIcons';
import { fadeUp } from '../../utils/animation';
import type { FounderContent } from '../../types/types-index';
import './meet-founder.css';

// The single shared "Meet the Founder" section: Home and About use it and read the
// 'founder' site_content row (Admin → Founder). Layout rules are in DESIGN_RULES.md.

export default function MeetTheFounder() {
  const [founder, setFounder] = useState<FounderContent>(DEFAULT_FOUNDER);

  const refresh = () =>
    getSiteContent<Partial<FounderContent>>('founder')
      .then(data => setFounder(mergeFounderWithDefaults(data)))
      .catch(() => {});

  useEffect(() => { void refresh(); }, []);
  // Live: Admin edits show at once.
  useLiveRefresh(['site_content'], refresh, PUBLIC_LIVE);

  const socialLinks = founder.social_links.filter(l => l.platform && l.url);
  // The first paragraph sits under the name; the others go on the right.
  const [lead, ...rest] = founder.description.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  const split = rest.length > 0;

  // Rendered twice: under the intro on wide screens, after the whole bio on phones.
  const socials = (show: string) => (
    <div className={`${show} flex-wrap items-center justify-center gap-3`}>
      {socialLinks.filter(link => getSocialHref(link.platform, link.url)).map((link, i) => (
        <a
          key={i}
          href={getSocialHref(link.platform, link.url)}
          target="_blank"
          rel="noopener noreferrer"
          title={link.platform}
          aria-label={link.platform}
          className="flex min-h-11 items-center gap-1.5 rounded-md text-primary transition-colors hover:text-primary-dark outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          {getSocialIcon(link.platform, 20)}
          <span className="ulaa-social-word">{link.platform}</span>
        </a>
      ))}
    </div>
  );

  return (
    // Centred block: heading on top, name and intro on the left, the rest of the bio on the right.
    <section className="bg-background px-4 pt-4 pb-10 sm:px-6 lg:px-8">
      <motion.div {...fadeUp()} className={`mx-auto grid max-w-[84rem] grid-cols-1 justify-items-center gap-5 ${split ? 'lg:grid-cols-[minmax(0,26rem)_minmax(0,42rem)] lg:justify-center lg:gap-x-12' : ''}`}>
        <span className={`font-script font-normal text-center text-primary ${split ? 'lg:col-span-2' : ''}`}>Meet the Founder</span>

        <div className="flex flex-col items-center gap-4 text-center">
          <div>
            <h2 className="script-title text-balance font-display font-bold text-dark">{founder.name}</h2>
            {founder.designation && <p className="mt-1 text-balance font-semibold text-dark-muted">{founder.designation}</p>}
          </div>

          {lead && <p className="text-balance whitespace-pre-line text-lg leading-relaxed text-dark">{lead}</p>}

          {socials(split ? 'hidden lg:flex' : 'flex')}
        </div>

        {split && (
          <div className="space-y-4 text-center text-base leading-relaxed text-dark-muted lg:text-left lg:border-l lg:border-primary/20 lg:pl-12">
            {rest.map((paragraph, i) => <p key={i} className="max-w-[68ch] text-pretty whitespace-pre-line">{paragraph}</p>)}
            {socials('flex lg:hidden')}
          </div>
        )}
      </motion.div>
    </section>
  );
}
