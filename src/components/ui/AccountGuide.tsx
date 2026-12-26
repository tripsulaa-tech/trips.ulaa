import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowsLeftRight, Camera, CreditCard, HandTap, IdentificationCard, MapPin, Timer, UserCircle, UsersThree,
} from '@phosphor-icons/react';
import Modal from './Modal';
import BottomSheet from './BottomSheet';
import Button from './Button';
import { useIsPhone } from '../../hooks/useIsPhone';
import { useCustomerAuth } from '../../context/useCustomerAuth';
import { currentPlace, signInPath } from '../../context/signInNext';
import { CUSTOMER_GOOGLE_LOGIN_ENABLED } from '../../constants/features';
import { ACCOUNT_NAV_ID, BOTTOM_NAV_ITEMS } from '../../constants/bottomNav';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Signed in: a short tour of what's inside. Signed out: also explains how to get in. */
  signedIn?: boolean;
}

const FEATURES: { icon: ReactNode; title: string; text: string }[] = [
  { icon: <Timer size={22} aria-hidden="true" />, title: 'Trip countdown', text: 'Days to go, meeting point and an Open in Maps link.' },
  { icon: <CreditCard size={22} aria-hidden="true" />, title: 'Payments', text: 'Every payment, balance due and a downloadable invoice.' },
  { icon: <IdentificationCard size={22} aria-hidden="true" />, title: 'Itinerary and Travel Card', text: 'Download them any time, even offline.' },
  { icon: <UsersThree size={22} aria-hidden="true" />, title: 'Saved travellers', text: 'Rebook in seconds with details filled in.' },
  { icon: <Camera size={22} aria-hidden="true" />, title: 'Trip photos', text: 'Your past trip albums in one place.' },
  { icon: <UserCircle size={22} aria-hidden="true" />, title: 'Profile', text: 'Keep your name, age, city, phone and emergency number. Booking forms fill in from it.' },
];

/** A small picture of the phone's bottom bar with the Account / Sign in tab lit, so people know where to tap. */
function NavMock({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="rounded-lg border border-background-warm bg-white p-2 shadow-card" aria-hidden="true">
      <div className="flex">
        {BOTTOM_NAV_ITEMS.map(({ id, label, Icon }) => {
          const isAccount = id === ACCOUNT_NAV_ID;
          return (
            <div key={id} className="flex min-w-0 flex-1 flex-col items-center gap-0.5 py-1">
              <span className={`flex h-8 w-8 items-center justify-center rounded-full ${isAccount ? 'bg-primary text-white ring-4 ring-primary/20' : 'text-dark-muted'}`}><Icon size={18} /></span>
              <span className={`truncate text-meta ${isAccount ? 'font-bold text-primary' : 'text-dark-muted'}`}>{isAccount ? (signedIn ? 'Account' : 'Sign in') : label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const TIPS = [
  'Press and hold a trip for quick actions.',
  'Swipe left or right to switch tabs, even inside Payments, Photos, Travellers and Profile.',
  'Tick off your documents checklist before you travel.',
  'Set your reminders in Profile, under Notifications.',
  'Need to correct a detail? Use Request change in Profile.',
];

/** A short "how My Account works" guide: three steps signed out, three signed in. */
export default function AccountGuide({ open, onClose, signedIn = false }: Props) {
  const phone = useIsPhone();
  const navigate = useNavigate();
  const { signInWithGoogle } = useCustomerAuth();
  const [step, setStep] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const last = signedIn ? 3 : 2;

  const close = () => { setStep(0); setErr(null); onClose(); };

  async function google() {
    if (busy) return;
    if (!CUSTOMER_GOOGLE_LOGIN_ENABLED) { close(); navigate(signInPath(window.location)); return; }
    setBusy(true);
    setErr(null);
    const r = await signInWithGoogle(currentPlace());
    if (!r.ok) { setBusy(false); setErr(r.message); }
  }

  const body = (
    <div className="pb-2">
      {step === 0 && (
        <div className="space-y-3 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary"><UserCircle size={40} aria-hidden="true" /></span>
          <h3 className="font-display text-2xl font-bold text-dark">Meet My Account</h3>
          <p className="text-body text-dark-muted">
            {signedIn
              ? 'Everything about your Ulaa trips lives here: bookings, payments, documents and photos.'
              : 'Your own corner of Ulaa. See your trips, payments, documents and photos in one place, and rebook faster.'}
          </p>
        </div>
      )}
      {step === 1 && (
        <div>
          <h3 className="mb-3 text-center font-display text-xl font-bold text-dark">What you can do</h3>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex items-start gap-3 rounded-lg bg-background p-3">
                <span className="mt-0.5 text-primary">{f.icon}</span>
                <span className="min-w-0"><span className="block text-sm font-semibold text-dark">{f.title}</span><span className="block text-xs text-dark-muted">{f.text}</span></span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {signedIn && step === 2 && (
        <div className="space-y-3">
          <h3 className="text-center font-display text-xl font-bold text-dark">Finding your way around</h3>
          <NavMock signedIn />
          <ul className="space-y-2">
            <li className="flex items-start gap-2 text-body text-dark"><UserCircle size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" /><span><b>Account</b> in the bottom bar always brings you back here. On a computer, use <b>My account</b> in the top menu.</span></li>
            <li className="flex items-start gap-2 text-body text-dark"><HandTap size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" /><span>Tap <b>Payments, Photos, Travellers or Profile</b> under your header. Tap the <b>back arrow</b> to come back.</span></li>
            <li className="flex items-start gap-2 text-body text-dark"><ArrowsLeftRight size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" /><span><b>Swipe</b> left or right to move between trips (Upcoming, Past, Cancelled, Waitlist) and between those four sections.</span></li>
          </ul>
        </div>
      )}
      {((signedIn && step === 3) || (!signedIn && step === 2)) && (signedIn ? (
        <div>
          <h3 className="mb-3 text-center font-display text-xl font-bold text-dark">Quick tips</h3>
          <ul className="space-y-2">{TIPS.map((t) => <li key={t} className="flex items-start gap-2 text-body text-dark"><MapPin size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />{t}</li>)}</ul>
        </div>
      ) : (
        <div className="space-y-3">
          <h3 className="text-center font-display text-xl font-bold text-dark">Getting in is one tap</h3>
          <NavMock signedIn={false} />
          <p className="text-center text-xs text-dark-muted">On your phone, tap <b>Sign in</b> in the bottom bar. On a computer, use <b>Sign in</b> at the top right. Or just continue with Google below.</p>
          <div className="rounded-lg bg-background p-3">
            <p className="text-body font-semibold text-dark">New to Ulaa?</p>
            <p className="text-xs text-dark-muted">Continue with Google. Your account is created the first time you sign in.</p>
          </div>
          <div className="rounded-lg bg-background p-3">
            <p className="text-body font-semibold text-dark">Already travelled or booked with us?</p>
            <p className="text-xs text-dark-muted">Use the Google account with the same email you booked with. Your trips and payments appear automatically.</p>
          </div>
          {err && <p role="alert" className="text-body text-danger-fg">{err}</p>}
        </div>
      ))}
      <div className="mt-4 flex justify-center gap-1.5" aria-hidden="true">
        {Array.from({ length: last + 1 }, (_, i) => i).map((i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? 'w-5 bg-primary' : 'w-1.5 bg-background-warm'}`} />)}
      </div>
    </div>
  );

  const footer = (
    <div className="flex gap-2">
      {step > 0
        ? <Button variant="ghost" size="md" onClick={() => setStep(step - 1)}>Back</Button>
        : !signedIn && <Button variant="ghost" size="md" onClick={close}>Maybe later</Button>}
      <div className="flex-1" />
      {step < last
        ? <Button variant="primary" size="md" onClick={() => setStep(step + 1)}>Next</Button>
        : signedIn
          ? <Button variant="primary" size="md" onClick={close}>Got it</Button>
          : <Button variant="primary" size="md" onClick={() => { void google(); }} disabled={busy}>{busy ? 'Opening Google…' : 'Continue with Google'}</Button>}
    </div>
  );

  if (phone) return <BottomSheet open={open} onClose={close} title="My Account" footer={footer}>{body}</BottomSheet>;
  return <Modal isOpen={open} onClose={close} title="My Account" size="md" footer={footer}>{body}</Modal>;
}
