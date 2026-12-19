import { Link } from 'react-router-dom';
import LegalDocument, { LegalList, LegalSection } from '../components/legal/LegalDocument';
import { usePageMeta } from '../hooks/usePageMeta';
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY, SITE_HOST, SITE_NAME, pageTitle } from '../constants/site';

export default function TermsPage() {
  usePageMeta({
    title: pageTitle('Terms of Service'),
    description: `The terms for using ${SITE_HOST} and booking trips with ${SITE_NAME}.`,
    path: '/terms',
  });

  return (
    <LegalDocument
      title="Terms of Service"
      updated="19 December 2026"
      intro={`These terms cover your use of ${SITE_HOST} and your bookings with ${SITE_NAME} ("Ulaa", "we", "us"). By using the site, sending an enquiry or booking a trip, you agree to them. If you don't agree, please don't use the site.`}
    >
      <LegalSection heading="1. Enquiries and bookings">
        <LegalList
          items={[
            'Sending a booking form is a request for seats. A booking is confirmed only when our team confirms it to you, usually by WhatsApp, phone or email.',
            'Seats are limited. If a trip is full, we may add you to the waitlist and contact you if a seat opens up.',
            'Trip prices, what is included, dates and meeting points are shown on each trip page. We take care to keep them accurate and will tell you if anything changes before you pay.',
            'Please give true and complete details, including a working phone number and emergency contact.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="2. Payments, trip terms and cancellations">
        <p>
          Each trip page has its own terms and cancellation policy. They form part of your booking and apply together
          with these terms. If they differ from this page for that trip, the trip&rsquo;s own terms apply. Please read
          them before you pay.
        </p>
        <p>
          Refunds, if any, follow the cancellation policy shown for your trip. Where we have already paid
          non-refundable costs to hotels, airlines, transport or activity providers, those costs may be deducted as the
          policy explains.
        </p>
      </LegalSection>

      <LegalSection heading="3. Your account">
        <p>
          You can sign in with an emailed code or with Google. Keep access to your email and Google account to yourself,
          and tell us if you think someone else has used your account. You&rsquo;re responsible for what happens under
          your account. We may suspend an account that is used to harm others or the site.
        </p>
      </LegalSection>

      <LegalSection heading="4. Travelling with Ulaa">
        <LegalList
          items={[
            'Travel, especially in the outdoors and in remote places, carries some risk. You travel at your own responsibility and should be comfortable with the activities described for the trip.',
            'Tell us beforehand about any health condition, allergy or need that could affect you or the group, so we can plan properly.',
            'Follow your trip leader\u2019s instructions, especially on safety, timings and local rules and customs.',
            'Ulaa is a community built on respect and safety. We may ask someone to leave a trip, without a refund beyond what the cancellation policy allows, if their behaviour puts others at risk or makes them feel unsafe.',
            'You are responsible for having valid ID and any documents or permits the trip needs, and for your own belongings.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="5. Photos and videos">
        <p>
          We may take photos and videos on trips and use them in trip albums, on this site and on our social media. If
          you prefer not to appear, tell your trip leader or write to us and we&rsquo;ll stop using them. See our{' '}
          <Link to="/privacy" className="font-medium text-primary hover:underline">Privacy Policy</Link> for how we handle
          your information.
        </p>
      </LegalSection>

      <LegalSection heading="6. Using the website">
        <p>Please don&rsquo;t:</p>
        <LegalList
          items={[
            'try to break, overload or get unauthorised access to the site, other people\u2019s accounts or our systems;',
            'copy the site automatically (scraping) or use it to send spam;',
            'post or send anything unlawful, abusive or misleading, including in the games and forms;',
            'pretend to be someone else or give someone else\u2019s details without their permission.',
          ]}
        />
      </LegalSection>

      <LegalSection heading="7. Our content">
        <p>
          The Ulaa name, logo, photos, text, designs and games on this site belong to us or the people who allowed us to
          use them. You may view and share links to the site, but you may not copy or reuse our content for commercial
          purposes without our written permission.
        </p>
      </LegalSection>

      <LegalSection heading="8. Other people&rsquo;s services">
        <p>
          The site links to, and our trips depend on, services run by others, such as hotels, transport and activity
          operators, WhatsApp, Instagram and Google. We choose partners carefully, but we don&rsquo;t control them and
          their own terms apply when you use them.
        </p>
      </LegalSection>

      <LegalSection heading="9. Our responsibility">
        <p>
          We will run your trip with reasonable care and skill. To the extent the law allows, we are not liable for loss
          or delay caused by things outside our reasonable control (such as weather, natural events, strikes, government
          orders or the acts of third-party providers), or for indirect losses. Nothing in these terms limits any right
          you have under law that cannot be limited, including for death or personal injury caused by our negligence.
        </p>
      </LegalSection>

      <LegalSection heading="10. Changes">
        <p>
          We may update the site, the trips we offer and these terms from time to time. The date at the top shows the
          latest version. A change to these terms does not alter the terms of a booking you have already made.
        </p>
      </LegalSection>

      <LegalSection heading="11. Governing law">
        <p>These terms are governed by the laws of India.</p>
      </LegalSection>

      <LegalSection heading="12. Contact us">
        <p>
          Questions about these terms? Write to{' '}
          <a className="font-medium text-primary hover:underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or call {CONTACT_PHONE_DISPLAY}.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
