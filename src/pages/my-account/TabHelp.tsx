import { useState } from 'react';
import { Info, SignOut } from '@phosphor-icons/react';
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
      'Questions about a refund? Tap the WhatsApp button.',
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
    title: 'Manage profile',
    lines: [
      'Booking forms fill in from these details.',
      'Save details keeps them on your account.',
      'Request change asks our team to update a booking you already made.',
    ],
  },
  notifications: {
    title: 'Notifications',
    lines: [
      'Switch on the reminders and updates you want.',
      'Choose whether we reach you on WhatsApp, email or both.',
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
          <ol className="space-y-2">
            {h.lines.map((line, i) => (
              <li key={line} className="flex items-center gap-3 rounded-lg bg-background p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary" aria-hidden="true">{i + 1}</span>
                <span className="min-w-0 text-body text-dark">{line}</span>
              </li>
            ))}
          </ol>
          <div className="mt-4 space-y-1">
            <button type="button" onClick={() => setOpen(false)} className={actionClass('primary', { full: true })}>Got it</button>
            {onFullTour && (
              <button type="button" onClick={() => { setOpen(false); onFullTour(); }} className={actionClass('ghost', { full: true })}>
                Show full tour
              </button>
            )}
          </div>
        </div>
      </ResponsiveSheet>
    </>
  );
}

/** Sign out, at the bottom of the Profile menu. WhatsApp help is the floating button, which already carries the account message. */
export function BottomActions({ onSignOut }: { onSignOut: () => void }) {
  return (
    <div className="mt-6 px-4">
      <button type="button" onClick={onSignOut} className={actionClass('ghost', { full: true })}>
        <SignOut size={18} aria-hidden="true" /> Sign out
      </button>
    </div>
  );
}
