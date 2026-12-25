import { Link } from 'react-router-dom';
import {
  Envelope as Mail,
  Phone,
  MapPin,
  Heart,
  House as Home,
  CaretRight as ChevronRight,
} from '@phosphor-icons/react';
import { getWhatsAppLink } from '../../utils/utils-index';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import { FOOTER_NAV_ITEMS } from '../../constants/bottomNav';
import { FOOTER_LOGO_SRC, SITE_HOST, SITE_ORIGIN, SITE_SHORT_NAME, BRAND_MOTTO, CONTACT_EMAIL, CONTACT_PHONE_E164, CONTACT_PHONE_DISPLAY, INSTAGRAM_URL, WHATSAPP_NUMBER, FOOTER_BLURB, FOOTER_REGION, FOOTER_REGION_LONG, FOOTER_SIGNOFF } from '../../constants/site';

const socialItems = [
  {
    label: 'Instagram',
    href: INSTAGRAM_URL,
    external: true,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    ),
  },
  {
    label: 'WhatsApp',
    href: getWhatsAppLink(WHATSAPP_NUMBER),
    external: true,
    icon: <WhatsAppIcon className="w-5 h-5 text-contact-whatsapp" />,
  },
  {
    label: 'Email',
    href: `mailto:${CONTACT_EMAIL}`,
    external: false,
    icon: <Mail className="w-5 h-5 text-contact-mail" />,
  },
];

export default function Footer() {
  const year = new Date().getFullYear();

  // Fixed quick links from constants/bottomNav.ts (the bottom-bar tabs plus Games).
  // Mobile nav row excludes Home (there's already a dedicated logo/home
  // link above it), matching the bottom nav bar's remaining tabs.
  const navItems = FOOTER_NAV_ITEMS
    .filter(item => item.to !== '/')
    .map(item => ({
      label: item.label,
      to: item.to,
      icon: item.Icon,
    }));

  // Desktop "Quick Links" column includes Home in addition to the same tabs.
  const quickLinks = [
    { label: 'Home', to: '/', icon: Home },
    ...navItems,
  ];

  return (
    <footer data-header-theme="dark" className="bg-dark text-cream/95 overflow-hidden">
      {/* ===================== MOBILE / TABLET ===================== */}
      <div className="lg:hidden">
        <div className="max-w-md mx-auto px-5 pt-5 pb-4 text-center">
          <div className="flex items-center justify-between gap-3">
            <Link to="/" className="min-w-0">
              <img src={FOOTER_LOGO_SRC} alt={`${SITE_SHORT_NAME} - ${BRAND_MOTTO}`} className="w-full max-w-[120px] h-auto" />
            </Link>
            <div className="flex shrink-0 gap-2">
              {socialItems.map(({ label, href, external, icon }) => (
                <a
                  key={label}
                  href={href}
                  {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  aria-label={label}
                  className="w-11 h-11 rounded-full border border-primary/40 flex items-center justify-center text-secondary"
                >
                  {icon}
                </a>
              ))}
            </div>
          </div>

          <nav aria-label="Footer" className="mt-3 flex flex-wrap justify-center gap-x-5 border-t border-white/10 pt-1">
            {navItems.map(({ label, to }) => (
              <Link key={to} to={to} className="flex min-h-[40px] items-center text-sm text-cream">{label}</Link>
            ))}
          </nav>

          <div className="flex flex-wrap items-center justify-center gap-x-4 text-xs">
            <a href={`tel:${CONTACT_PHONE_E164}`} className="flex min-h-[36px] items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-contact-phone" />{CONTACT_PHONE_DISPLAY}
            </a>
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-contact-location" />{FOOTER_REGION}
            </span>
          </div>

          <p className="mt-2 text-xs text-cream/60">
            <Link to="/privacy" className="inline-block py-1.5">Privacy Policy</Link>
            {' · '}
            <Link to="/terms" className="inline-block py-1.5">Terms of Service</Link>
          </p>
          <p className="text-xs text-cream/50">© {year} {SITE_SHORT_NAME}. All rights reserved.</p>
        </div>
      </div>

      {/* ===================== DESKTOP ===================== */}
      <div className="hidden lg:block relative px-6 xl:px-10 py-10">
        <div className="relative max-w-[84rem] mx-auto grid grid-cols-[1.3fr_1fr_1fr_1fr] gap-x-10 xl:gap-x-16">
          {/* Logo + description */}
          <div>
            <Link to="/" className="inline-block">
              <img
                src={FOOTER_LOGO_SRC}
                alt={`${SITE_SHORT_NAME} - ${BRAND_MOTTO}`}
                className="w-full max-w-[210px] h-auto"
              />
            </Link>
            <p className="mt-3 text-cream/60 text-base leading-relaxed max-w-sm">
              {FOOTER_BLURB}
            </p>
          </div>

          {/* Quick Links */}
          <div className="border-l border-white/10 pl-10 xl:pl-14">
            <h3 className="text-secondary text-sm font-button font-semibold tracking-[0.15em] uppercase">
              Quick Links
            </h3>
            <span className="mt-2 block w-8 h-px bg-secondary" />
            <ul className="mt-4 space-y-5">
              {quickLinks.map(({ label, to, icon: Icon }) => (
                <li key={to}>
                  <Link
                    to={to}
                    className="group flex items-center gap-2.5 text-cream/90 hover:text-secondary transition-colors text-base"
                  >
                    <Icon className="w-4 h-4 text-secondary shrink-0" strokeWidth={1.75} />
                    {label}
                    <ChevronRight
                      className="w-4 h-4 text-cream/60 group-hover:text-secondary group-hover:translate-x-0.5 transition-all"
                      strokeWidth={2}
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div className="border-l border-white/10 pl-10 xl:pl-14">
            <h3 className="text-secondary text-sm font-button font-semibold tracking-[0.15em] uppercase">
              Contact
            </h3>
            <span className="mt-2 block w-8 h-px bg-secondary" />
            <ul className="mt-4 space-y-5 text-base">
              <li>
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="flex items-center gap-2.5 text-cream/90 hover:text-secondary transition-colors"
                >
                  <Mail className="w-4 h-4 text-contact-mail shrink-0" strokeWidth={1.75} />
                  {CONTACT_EMAIL}
                </a>
              </li>
              <li>
                <a
                  href={`tel:${CONTACT_PHONE_E164}`}
                  className="flex items-center gap-2.5 text-cream/90 hover:text-secondary transition-colors"
                >
                  <Phone className="w-4 h-4 text-contact-phone shrink-0" strokeWidth={1.75} />
                  {CONTACT_PHONE_DISPLAY}
                </a>
              </li>
              <li className="flex items-start gap-2.5 text-cream/90">
                <MapPin className="w-4 h-4 text-contact-location shrink-0 mt-0.5" strokeWidth={1.75} />
                {FOOTER_REGION_LONG}
              </li>
            </ul>
          </div>

          {/* Follow Us */}
          <div className="border-l border-white/10 pl-10 xl:pl-14">
            <h3 className="text-secondary text-sm font-button font-semibold tracking-[0.15em] uppercase">
              Follow Us
            </h3>
            <span className="mt-2 block w-8 h-px bg-secondary" />
            <div className="mt-4 flex items-center gap-3">
              {socialItems.map(({ label, href, external, icon }) => (
                <a
                  key={label}
                  href={href}
                  {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  aria-label={label}
                  className="w-11 h-11 rounded-full border border-primary/40 flex items-center justify-center text-cream/90 hover:text-secondary hover:bg-primary/10 transition-colors"
                >
                  {icon}
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="relative max-w-[84rem] mx-auto mt-8 pt-5 border-t border-white/10 flex items-center justify-center gap-3 text-sm text-cream/60">
          <span className="flex items-center gap-1.5">
            Made with <Heart className="w-3.5 h-3.5 text-secondary fill-secondary" /> {FOOTER_SIGNOFF}
          </span>
          <span className="h-3.5 w-px bg-white/15" />
          <span>© {year} {SITE_SHORT_NAME} · <a href={SITE_ORIGIN} className="hover:text-secondary transition-colors">{SITE_HOST}</a> · All rights reserved.</span>
          <span className="h-3.5 w-px bg-white/15" />
          <span className="flex items-center gap-3">
            <Link to="/privacy" className="hover:text-secondary transition-colors">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-secondary transition-colors">Terms of Service</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
