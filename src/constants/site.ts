/** The public website. Change the domain here only: emails, PDFs, page meta, the footer and the
 *  Logo Studio email preview all read it from this file. */
export const SITE_HOST = 'www.ulaatrips.com';
export const SITE_ORIGIN = `https://${SITE_HOST}`;

/** Public contact + social details. Change them here only: the footer, contact page, PDFs,
 *  page meta and index.html (via the Vite plugin) all read them from this file. */
export const CONTACT_EMAIL = 'trips.ulaa@gmail.com';
export const CONTACT_PHONE_E164 = '+916381336772';
export const CONTACT_PHONE_DISPLAY = '+91 63813 36772';
/** wa.me format: digits only, with country code, no "+". */
export const WHATSAPP_NUMBER = CONTACT_PHONE_E164.replace(/\D/g, '');
export const INSTAGRAM_HANDLE = 'ulaa.trips';
export const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE}`;
export const LOGO_URL = `${SITE_ORIGIN}/ULAA-logo.png`;
/** The picture shown when the site link is shared (WhatsApp, Instagram, Facebook, X). The main logo is
 *  transparent, so it vanishes on dark chat backgrounds; this one sits on the cream brand background. */
export const SHARE_IMAGE_URL = `${SITE_ORIGIN}/ULAA-share.png`;
/** Header and footer logos are fixed files in /public. They are not stored in the database and
 *  cannot be changed from the admin: to change them, replace the files and redeploy. */
export const HEADER_LOGO_SRC = '/ULAA-logo-Header.png';
export const FOOTER_LOGO_SRC = '/ULAA-logo-Footer.png';
export const BRAND_TAGLINE = 'Girls-Only Travel Community';

/** Brand copy used in page titles, meta tags, alt text and the footer. Change it here only.
 *  index.html reads SITE_NAME, SITE_SHORT_NAME, BRAND_MOTTO and SITE_DESCRIPTION through the
 *  Vite plugin, so the static HTML and the React pages never drift apart. */
export const SITE_NAME = 'Ulaa Trips';
export const SITE_SHORT_NAME = 'Ulaa';
export const BRAND_MOTTO = 'Unseen. Local. Adventures. Activities.';
export const DEFAULT_SITE_DESCRIPTION = 'Curated girls-only trips, in India and beyond.';
/** Christmas sale meta text; drops back to the default by itself after 1 January 2027 (IST).
 *  To revert sooner, export DEFAULT_SITE_DESCRIPTION alone. */
const SALE_DESCRIPTION = 'Girls-only Vietnam trip, 14–20 March 2027. Christmas sale on until 1 January 2027.';
const SALE_ON = Date.now() < Date.parse('2027-01-02T00:00:00+05:30');
export const SITE_DESCRIPTION = SALE_ON ? SALE_DESCRIPTION : DEFAULT_SITE_DESCRIPTION;

/** Added to the home description while the sale runs; index.html gets it at build time. */
export const HOME_SALE_LINE = SALE_ON ? ' Vietnam Mar 2027 from ₹51,999.' : '';
export const SEO_HOME_TITLE='Girls-Only Trips from Tamil Nadu | Ulaa Trips – Women-Only Travel with Tamil Host';
export const SEO_HOME_DESCRIPTION='Ulaa Trips runs safe girls-only group trips for women from Coimbatore, Chennai & Tamil Nadu. Small groups, Tamil female host, 115+ happy travellers.' + HOME_SALE_LINE;
export const SEO_TRIPS_TITLE='Upcoming Girls-Only Trips 2027 | Ulaa Trips';
export const SEO_TRIPS_DESCRIPTION='Book upcoming women-only group trips with Ulaa: Vietnam 14–20 Mar 2027' + (SALE_ON ? ' from ₹51,999' : '') + ', reserve ₹19,999. Girls only, max 15, Tamil host. No payment to enquire.';
export const SEO_ABOUT_TITLE='About Ulaa Trips – Girls-Only Travel Community from Tamil Nadu | Ulaa Trips';
export const SEO_ABOUT_DESCRIPTION='Meet Ulaa Trips, the girls-only travel community from Coimbatore, Tamil Nadu. 115+ women travellers, small groups and a Tamil female host on every trip.';
export const SEO_VIETNAM_TITLE='Vietnam Girls-Only Trip 14–20 Mar 2027' + (SALE_ON ? ' – ₹51,999' : '') + ' | Ulaa Trips';
export const SEO_VIETNAM_DESCRIPTION='7-day women-only Vietnam trip: Hanoi, Ha Long Bay cruise, Hoi An, Da Nang, Ba Na Hills. Tamil host, premium stays, e-visa included. Reserve ₹19,999.' + (SALE_ON ? ' Offer ends 1 Jan.' : '');
export const organizationJsonLd=()=>({'@context':'https://schema.org','@type':['TravelAgency','LocalBusiness'],'name':SITE_NAME,'url':SITE_ORIGIN+'/','logo':LOGO_URL,'image':SHARE_IMAGE_URL,'description':SEO_HOME_DESCRIPTION,'email':CONTACT_EMAIL,'telephone':CONTACT_PHONE_E164,'address':{'@type':'PostalAddress','addressLocality':'Coimbatore','addressRegion':'Tamil Nadu','addressCountry':'IN'},'areaServed':['Coimbatore','Chennai','Tamil Nadu','India'],'sameAs':[INSTAGRAM_URL]});
export const breadcrumbJsonLd=(items:{name:string;path:string}[])=>({'@context':'https://schema.org','@type':'BreadcrumbList','itemListElement':items.map((it,i)=>({'@type':'ListItem','position':i+1,'name':it.name,'item':SITE_ORIGIN+it.path}))});
/** "About Us" -> "About Us | Ulaa Trips"; no argument -> "Ulaa Trips". */
export const pageTitle = (name?: string): string => (name ? `${name} | ${SITE_NAME}` : SITE_NAME);

/** The response-time promise shown on the contact page, booking section, About steps and PDFs.
 *  Reads as "…we'll get back to you {RESPONSE_TIME}." */
export const RESPONSE_TIME = 'within 24 hours';

/** Prefilled text when a visitor opens WhatsApp from the site or a PDF without a custom message. */
export const WHATSAPP_DEFAULT_MESSAGE = 'Hi! I am interested in Ulaa trips.';

/** Footer copy (the mobile and desktop layouts show different blurbs on purpose). */
export const FOOTER_BLURB = 'Curated girls-only trips, in India and beyond.';
export const FOOTER_REGION = 'India';
export const FOOTER_REGION_LONG = 'India - Explore Everywhere';
export const FOOTER_SIGNOFF = 'for the fearless women of India.';
