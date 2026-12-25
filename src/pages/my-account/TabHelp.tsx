import { useState } from 'react';
import { Info, SignOut } from '@phosphor-icons/react';
import { WhatsAppIcon } from '../../components/icons/WhatsAppIcon';
import { WHATSAPP_NUMBER } from '../../constants/site';
import { getWhatsAppLink } from '../../utils/utils-index';
import { ResponsiveSheet } from './extras';
import { actionClass } from './actionStyles';
import { TAB_LABEL, type Tab } from './helpers';

/** What each page of the account is for and how to use it, in a few plain lines. Shown when the small ⓘ is tapped. */
const HELP: Record<Tab, { title: string; lines: string[] }> = {
  upcoming: {
    title: 'Upcoming trips',
    lines: [
      'These are the trips you have booked and that have not started yet.',
      'Tap a trip to see its details. Press and hold it for quick actions.',
      'If a balance is pending you will see a Pay balance button. Your itinerary and Travel Card can be downloaded here too.',
    ],
  },
  past: {
    title: 'Past trips',
    lines: [
      'Trips you have already travelled on with Ulaa.',
      'Tap a trip to see what you paid and to download your invoice.',
      'Photo albums for these trips are in the Photos section.',
    ],
  },
  cancelled: {
    title: 'Cancelled bookings',
    lines: [
      'Bookings that were cancelled, with the refund amount.',
      'Tap a booking to see the cancellation details.',
      'Questions about a refund? Use Message us on WhatsApp below.',
    ],
  },
  waitlist: {
    title: 'Waitlist',
    lines: [
      'Trips that were full when you joined the waitlist.',
      'Your place in the queue is shown on each card.',
      'When a seat opens up we message you. The card then says Seat available for you, so book it before the offer time ends.',
    ],
  },
  payments: {
    title: 'Payments',
    lines: [
      'Every payment you have made, trip by trip, with how much is still to pay.',
      'Tap a trip to open or fold its payments.',
      'Use Download invoice to save a receipt for any paid amount.',
    ],
  },
  photos: {
    title: 'Trip photos',
    lines: [
      'Photo albums from your past trips, once our team has published them.',
      'Tap an album to see all the photos.',
      'Nothing here yet? Albums appear after your trip, so check back in a few days.',
    ],
  },
  travellers: {
    title: 'Saved travellers',
    lines: [
      'Save family and friends here once, with their name and contact details.',
      'Next time you book, choose Group and pick them. Only their names show on the form, and you can open a name to see their details.',
      'Tap Book a trip beside a name to start a booking with their details filled in.',
    ],
  },
  rewards: {
    title: 'Refer & earn',
    lines: [
      'Share your code with a friend.',
      'They mention it when they book with us.',
      'After their trip our team adds your reward here.',
    ],
  },
  details: {
    title: 'Profile',
    lines: [
      'Your name, age, city, phone and emergency number. Booking forms fill in from these.',
      'Save details keeps them on your account. Request change asks our team to update them on a booking you already made.',
      'You can also set your reminders under Notifications.',
    ],
  },
};

/** A small ⓘ that opens a short "what is this page" note for the tab it sits on. */
export function TabHelpButton({ tab, onFullTour, className = '' }: { tab: Tab; onFullTour?: () => void; className?: string }) {
  const [open, setOpen] = useState(false);
  const h = HELP[tab];
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`How ${TAB_LABEL[tab]} works`}
        className={`outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/10 active:bg-primary/15 ${className}`}
      >
        <Info size={20} weight="bold" aria-hidden="true" />
      </button>
      <ResponsiveSheet open={open} onClose={() => setOpen(false)} title={h.title}>
        <div className="pb-2">
          <ul className="space-y-2.5">
            {h.lines.map((line) => (
              <li key={line} className="flex gap-2.5 text-body text-dark">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
          {onFullTour && (
            <button type="button" onClick={() => { setOpen(false); onFullTour(); }} className="mt-4 text-sm font-semibold text-primary underline outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
              Show the full tour of My Account
            </button>
          )}
        </div>
      </ResponsiveSheet>
    </>
  );
}

/** Message us on WhatsApp (the message depends on the open tab) and Sign out, kept together at the bottom of the account. */
export function BottomActions({ whatsAppMessage, onSignOut }: { whatsAppMessage: string; onSignOut: () => void }) {
  return (
    <div className="mt-6 space-y-2 px-4">
      <a
        href={getWhatsAppLink(WHATSAPP_NUMBER, whatsAppMessage)}
        target="_blank"
        rel="noopener noreferrer"
        className={actionClass('whatsapp', { full: true })}
      >
        <WhatsAppIcon className="h-5 w-5" /> Message us on WhatsApp
      </a>
      <button type="button" onClick={onSignOut} className={actionClass('ghost', { full: true })}>
        <SignOut size={18} aria-hidden="true" /> Sign out
      </button>
    </div>
  );
}
