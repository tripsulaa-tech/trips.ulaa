// Encouraging words for customers who have not joined a trip yet. Shown in the
// empty state of every My Account tab (trips, payments, photos, travellers,
// profile) so a new account feels like an invitation instead of a blank page.

export type MotivationKey = 'upcoming' | 'past' | 'cancelled' | 'waitlist' | 'payments' | 'photos' | 'travellers' | 'details';

export interface Motivation {
  title: string;
  text: string;
}

export const MOTIVATION: Record<MotivationKey, Motivation> = {
  upcoming: {
    title: 'Your first adventure is waiting',
    text: 'Every great story starts with one yes. Pick a trip, pack light, and leave the rest to us.',
  },
  past: {
    title: 'Your travel stories will live here',
    text: 'Join your first trip and this page fills up with memories, new friends and moments you will talk about for years.',
  },
  cancelled: {
    title: 'A clean slate, and that is a good thing',
    text: 'Nothing is cancelled because your journey has not started yet. Find a trip that makes you smile and say yes.',
  },
  waitlist: {
    title: 'Plenty of seats to choose from',
    text: 'You are not waiting on anything. Spots are open on our upcoming trips, so grab yours before they fill up.',
  },
  payments: {
    title: 'Nothing to pay yet',
    text: 'Once you book your first trip, every payment and invoice is kept safe right here. Your first adventure is closer than you think.',
  },
  photos: {
    title: 'Your album starts with your first trip',
    text: 'Join a trip and the smiles, sunsets and silly moments will show up here, ready to relive and share.',
  },
  travellers: {
    title: 'Better trips happen with your people',
    text: 'Save family and friends here once, and booking together takes just a tap. Who would you love to travel with?',
  },
  details: {
    title: 'You are one step from your first trip',
    text: 'Keep your details ready so booking takes seconds when you find the trip that feels right.',
  },
};
