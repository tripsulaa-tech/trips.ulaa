import { useState, useEffect } from 'react';
import { GenderFemale, SealCheck, ShieldCheck, MapTrifold, UsersThree, HandHeart } from '@phosphor-icons/react';
import { useLiveRefresh, PUBLIC_LIVE } from '../../hooks/useLiveRefresh';
import { getSiteContent } from '../../services/api';
import { DEFAULT_WHY_ULAA } from '../../constants/why-ulaa';
import type { WhyUlaaContent } from '../../types/types-index';

// The icon follows the title, so it stays right if Admin reorders the items.
// A renamed item that matches nothing takes the icon for its position.
const ICONS = [
  { match: /girl|women|female/i, Icon: GenderFemale, line: 'Women travellers only' },
  { match: /verified|organi[sz]er|leader/i, Icon: SealCheck, line: 'Trusted trip leaders' },
  { match: /safe/i, Icon: ShieldCheck, line: 'Support all the way' },
  { match: /destination|hidden/i, Icon: MapTrifold, line: 'Off the usual trail' },
  { match: /group/i, Icon: UsersThree, line: 'Close-knit company' },
  { match: /local|experience/i, Icon: HandHeart, line: 'Live like a local' },
];

export default function WhyULAA() {
  const [content, setContent] = useState<WhyUlaaContent>(DEFAULT_WHY_ULAA);

  const refresh = () =>
    getSiteContent<WhyUlaaContent>('why_ulaa')
      .then(data => { if (data) setContent(data); })
      .catch(() => {});

  useEffect(() => { void refresh(); }, []);
  // Live: Admin edits show at once.
  useLiveRefresh(['site_content'], refresh, PUBLIC_LIVE);

  return (
    <section className="ulaa-why-bar" aria-labelledby="ulaa-why-title">
      <h2 id="ulaa-why-title" className="sr-only">{content.sub_heading || 'Why Choose Us'}</h2>
      <ul>
        {content.features.slice(0, 6).map(({ title }, index) => {
          const { Icon, line } = ICONS.find(item => item.match.test(title)) ?? ICONS[index];
          return (
            <li key={index}>
              <span><Icon size={20} weight="duotone" aria-hidden="true" /></span>
              <div>
                <h3>{title}</h3>
                <p>{line}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
