import { Link } from 'react-router-dom';
import LegalDocument, { LegalList, LegalSection } from '../components/legal/LegalDocument';
import { usePageMeta } from '../hooks/usePageMeta';
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY, RESPONSE_TIME, SITE_HOST, SITE_NAME, pageTitle } from '../constants/site';

export default function PrivacyPage() {
  usePageMeta({
    title: pageTitle('Privacy Policy'),
    description: `How ${SITE_NAME} collects, uses and protects your personal information when you enquire, book or sign in.`,
    path: '/privacy',
  });

  return (
    <LegalDocument
      title="Privacy Policy"
      updated="19 December 2026"
      intro={`This policy explains what personal information ${SITE_NAME} ("Ulaa", "we", "us") collects on ${SITE_HOST}, why we collect it, who sees it, and the choices you have. We only collect what we need to run our trips and look after you while you travel.`}
    >
      <LegalSection heading="1. What we collect">
        <p>It depends on what you do on the site:</p>
        <LegalList
          items={[
            <><strong>Trip enquiries and bookings:</strong> your name, age, phone number, email address, city, an emergency contact, the number of seats and package you want, and any message or preferences you write.</>,
            <><strong>Contact form and waitlist:</strong> your name, email, phone number (optional) and message.</>,
            <><strong>Signing in:</strong> your email address. If you choose &ldquo;Continue with Google&rdquo;, Google also shares your name with us along with your email. See section 4.</>,
            <><strong>Games:</strong> the nickname you type and your answers, used only to run the game room you join.</>,
            <><strong>Trip photos:</strong> photos taken on our trips, which may show the travellers who were there. See section 6.</>,
            <><strong>Basic usage data:</strong> which pages are visited and the type of device and browser, collected as anonymous analytics. We do not build advertising profiles.</>,
          ]}
        />
        <p>We do not collect card numbers, bank details or passwords on this website.</p>
      </LegalSection>

      <LegalSection heading="2. How we use it">
        <LegalList
          items={[
            'To reply to your enquiry, confirm seats, and plan and run your trip.',
            'To contact you by phone, WhatsApp or email about your booking, payments and trip updates.',
            'To reach your emergency contact if something happens on a trip.',
            'To sign you in and show you your own trips and bookings.',
            'To keep the website secure, fix problems and understand which pages are useful.',
            'To meet legal, tax and accounting obligations.',
          ]}
        />
        <p>We don&rsquo;t sell your information, and we don&rsquo;t use it for third-party advertising.</p>
      </LegalSection>

      <LegalSection heading="3. Who we share it with">
        <p>Only the people and services needed to do the job:</p>
        <LegalList
          items={[
            <><strong>Trip partners</strong> such as hotels, transport providers, activity operators and trip leaders, who receive only what they need (usually your name and, where required, contact or emergency details).</>,
            <><strong>Service providers</strong> that help us run the site: Supabase (database and sign-in), Vercel (hosting and analytics), Cloudflare (image delivery), our email provider (sign-in codes and booking emails), and Google (if you use Google sign-in). They process data for us under their own security and privacy commitments.</>,
            <><strong>Authorities</strong> when the law requires it, or to protect someone&rsquo;s safety.</>,
          ]}
        />
        <p>Your data may be stored on servers outside India because of the services above.</p>
      </LegalSection>

      <LegalSection heading="4. Signing in with Google">
        <p>
          If you choose &ldquo;Continue with Google&rdquo;, we receive your name and email address from your Google
          account, and nothing else. We use them only to create and recognise your Ulaa account and to match it with
          your bookings. We never access your Gmail, contacts, Drive, calendar or any other Google data. We do not use
          Google account information for advertising or share it with anyone other than the service providers in
          section 3, who help us operate sign-in.
        </p>
        <p>
          You can also sign in with an emailed code instead. If you signed up using the same email both ways, you get the
          same account.
        </p>
      </LegalSection>

      <LegalSection heading="5. Cookies and storage on your device">
        <p>
          We don&rsquo;t use advertising cookies. Your browser&rsquo;s local storage is used to keep you signed in, to
          remember a booking form you haven&rsquo;t finished, and to make the site load faster. Our analytics are
          cookie-free. You can clear this data at any time in your browser settings, though you&rsquo;ll be signed out
          and lose unsent drafts.
        </p>
      </LegalSection>

      <LegalSection heading="6. Photos from our trips">
        <p>
          We take photos on trips and may show them in our trip albums, on this website and on our social media. If you
          don&rsquo;t want to appear, tell the trip leader or write to us at any time and we&rsquo;ll stop using your
          photos and remove them from places we control.
        </p>
      </LegalSection>

      <LegalSection heading="7. How long we keep it">
        <p>
          We keep booking and traveller details for as long as we need them to run your trip, handle any questions or
          disputes afterwards, and meet our legal and accounting duties. Enquiries that never become bookings are kept
          for a shorter time. When we no longer need information, we delete it or make it anonymous.
        </p>
      </LegalSection>

      <LegalSection heading="8. Keeping it safe">
        <p>
          Your data is held in access-controlled systems, sent over encrypted connections, and only our team members who
          need it can see it. No system is perfectly secure, so if you think your account has been misused, contact us
          straight away.
        </p>
      </LegalSection>

      <LegalSection heading="9. Your rights">
        <p>Under India&rsquo;s Digital Personal Data Protection Act, 2023 and similar laws, you can ask us to:</p>
        <LegalList
          items={[
            'tell you what personal information we hold about you;',
            'correct anything that is wrong or out of date;',
            'delete your information, including your Ulaa account, unless we must keep some of it by law;',
            'stop using your information where you gave consent, by withdrawing that consent.',
          ]}
        />
        <p>
          Write to <a className="font-medium text-primary hover:underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>{' '}
          from the email address you used with us. We aim to reply {RESPONSE_TIME}, and to complete requests within a
          reasonable time. If you are unhappy with our answer, tell us and we&rsquo;ll look again; you can also complain
          to the Data Protection Board of India.
        </p>
      </LegalSection>

      <LegalSection heading="10. Children">
        <p>
          Our website and sign-in are meant for adults. We don&rsquo;t knowingly collect information from anyone under 18
          without a parent or guardian involved. If you think a child has given us information, contact us and
          we&rsquo;ll delete it.
        </p>
      </LegalSection>

      <LegalSection heading="11. Changes to this policy">
        <p>
          If we change how we handle your information, we&rsquo;ll update this page and the date at the top. For
          significant changes we&rsquo;ll also tell you by email or on the site.
        </p>
      </LegalSection>

      <LegalSection heading="12. Contact us">
        <p>
          {SITE_NAME}: <a className="font-medium text-primary hover:underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          {' '}or {CONTACT_PHONE_DISPLAY}. You can also use our{' '}
          <Link to="/contact" className="font-medium text-primary hover:underline">contact page</Link>.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
