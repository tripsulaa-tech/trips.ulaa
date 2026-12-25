import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { motion } from 'framer-motion';
import {
  EnvelopeSimple,
  InstagramLogo as Instagram,
  MapPin,
  CheckCircle,
  WarningCircle as AlertCircle,
  PaperPlaneTilt as Send,
  ArrowRight,
  LockSimple,
  Leaf,
  Heart,
  MapTrifold,
  TreePalm,
} from '@phosphor-icons/react';
import Layout from '../components/layout/Layout';
import Button from '../components/ui/Button';
import SectionTitle from '../components/ui/SectionTitle';
import TripHighlightIconDisplay from '../components/ui/TripHighlightIconDisplay';
import { WhatsAppIcon } from '../components/icons/WhatsAppIcon';
import { submitContactEnquiry } from '../services/api';
import { useBotTrap } from '../utils/botProtection';
import HoneypotField from '../components/ui/HoneypotField';
import { inputClass, errorClass, labelClass } from '../components/ui/formStyles';
import KeyboardNavSuggestionDropdown from '../components/ui/KeyboardNavSuggestionDropdown';
import { handleSuggestionKeyDown } from '../components/ui/suggestionKeyNav';
import { getEmailDomainSuggestions } from '../constants/emailDomains';
import { getWhatsAppLink } from '../utils/utils-index';
import { useScrollRestoration } from '../hooks/useScrollRestoration';
import { usePageMeta } from '../hooks/usePageMeta';
import { validateEmail, validateFullName, validateOptionalPhone } from '../utils/formValidation';
import { fadeUp } from '../utils/animation';
import contactImg from '../assets/hero.webp';

import { Phone as CallIcon, EnvelopeSimple as MailIcon, InstagramLogo as InstaIcon } from '@phosphor-icons/react';
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_E164, INSTAGRAM_HANDLE, INSTAGRAM_URL, RESPONSE_TIME, WHATSAPP_NUMBER, pageTitle } from '../constants/site';
import { CONTACT_MESSAGE_MAX_LENGTH } from '../constants/limits';

interface ContactForm {
  name: string;
  email: string;
  phone?: string;
  message: string;
}

const EMAIL = CONTACT_EMAIL;
const MAX_SUGGESTIONS = 6;
const MESSAGE_SOFT_LIMIT = CONTACT_MESSAGE_MAX_LENGTH;

// Three reassurance chips under the hero copy.
const HERO_CHIPS = [
  { Icon: Leaf, label: 'Real People' },
  { Icon: Heart, label: 'Quick Responses' },
  { Icon: MapTrifold, label: 'Personalized Plans' },
] as const;

// "Why Travel with Ulaa?" strip at the foot of the page. Uses the same solid,
// filled icon-circle treatment (TripHighlightIconDisplay) as the "Why You'll
// Love This Trip" cards on the trip detail page, rather than a hover-only
// pastel state, so the promise reads clearly without needing a hover/tap.
const WHY_ULAA = [
  {
    icon: 'users-three',
    title: 'Women-First Community',
    description: 'A safe, supportive space for women travelers.',
  },
  {
    icon: 'leaf',
    title: 'Authentic Experiences',
    description: 'Hidden gems, local stories and real connections.',
  },
  {
    icon: 'heart',
    title: 'Trip Assistance',
    description: "From planning to packing, we're with you.",
  },
  {
    icon: 'star',
    title: 'Thoughtfully Curated',
    description: 'Small groups, big memories.',
  },
] as const;

export default function ContactPage() {
  // Remember and restore scroll position when leaving/returning via the
  // bottom nav, same as the trips pages. The form is static, so there's no
  // async load to wait on before restoring.
  useScrollRestoration('/contact', true);

  usePageMeta({
    title: pageTitle('Contact Us'),
    description: "Got questions, custom plans, or just want to say hi? Reach the Ulaa team on WhatsApp, email or Instagram.",
    path: '/contact',
  });

  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const { register, handleSubmit, control, formState: { errors }, reset, setValue } = useForm<ContactForm>();
  // Best-effort bot mitigation (honeypot field + minimum fill time) — see
  // src/utils/botProtection.ts.
  const { honeypotRef, isLikelyBot } = useBotTrap();

  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const emailReg = register('email', { required: 'Enter your email', validate: validateEmail });
  const handleEmailInput = (value: string) => {
    const matches = getEmailDomainSuggestions(value, MAX_SUGGESTIONS);
    setSuggestions(matches);
    setActiveSuggestion(-1);
    setSuggestionsOpen(matches.length > 0);
  };
  const selectSuggestion = (email: string) => {
    setValue('email', email, { shouldValidate: true, shouldDirty: true });
    setSuggestionsOpen(false);
    setActiveSuggestion(-1);
  };

  const messageLength = useWatch({ control, name: 'message', defaultValue: '' })?.length ?? 0;

  const onSubmit = async (data: ContactForm) => {
    // Silently no-op on a likely-bot submission rather than surfacing an
    // error, so a scripted submitter gets no useful signal back.
    if (isLikelyBot()) {
      setStatus('success');
      return;
    }
    try {
      setStatus('loading');
      await submitContactEnquiry({
        full_name: data.name,
        email: data.email,
        phone: data.phone,
        message: data.message,
      });
      setStatus('success');
      reset();
    } catch (err) {
      setStatus('error');
      if (err instanceof Error && err.message === 'DUPLICATE_ENQUIRY') {
        setErrorMsg("Looks like you've already sent this exact message - we've got it and will get back to you shortly.");
      } else if (err instanceof Error && err.message === 'CAPTCHA_REQUIRED') {
        setErrorMsg("We couldn't verify your browser. Please tap submit to try again. If it still fails, message us on WhatsApp.");
      } else if (err instanceof Error && err.message === 'RATE_LIMITED') {
        setErrorMsg("We've received several messages from these details just now. Please wait a few minutes and try again, or reach us on WhatsApp.");
      } else {
        setErrorMsg('Something went wrong. Please try again.');
      }
    }
  };

  return (
    <Layout>
      {/* ---------------------------------------------------------------
          Hero — warm cream band, editorial headline on the left and a
          blob-masked photo collage on the right (script note, rotating
          "explore more together" seal, torn sticky note).
         --------------------------------------------------------------- */}
      <div className="pt-16 lg:pt-20">
<section className="relative overflow-hidden bg-gradient-to-br from-background-warm via-background to-cream px-4 sm:px-6 lg:px-8 py-8 sm:py-16 lg:py-8">
        <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
        <div className="max-w-[84rem] mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-8 items-center">
            <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
              <p className="font-button text-primary text-xs sm:text-xs font-semibold uppercase tracking-[0.3em]">
                Let's stay connected
              </p>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-bold text-dark leading-[1.1] mt-4">
                Let's plan your<br className="hidden sm:block" /> next adventure{' '}
                <span className="font-script script-inline font-normal text-primary text-5xl sm:text-6xl lg:text-[4rem] leading-none inline-block -rotate-3 ml-1">
                  together.
                </span>
              </h1>

              <p className="text-dark-muted mt-5 max-w-md leading-relaxed">
                Got questions, custom plans, or just want to say hi?
                We're all ears - drop us a message and we'll get back to you soon.
              </p>

              {/* Phones: reach us in one tap, without scrolling to the form. */}
              <div className="mt-5 grid grid-cols-4 gap-2 sm:hidden">
                {[
                  { label: 'Call', href: `tel:${CONTACT_PHONE_E164}`, Icon: CallIcon, color: 'text-primary' },
                  { label: 'WhatsApp', href: getWhatsAppLink(WHATSAPP_NUMBER), Icon: WhatsAppIcon, color: 'text-primary' },
                  { label: 'Email', href: `mailto:${EMAIL}`, Icon: MailIcon, color: 'text-primary' },
                  { label: 'Instagram', href: INSTAGRAM_URL, Icon: InstaIcon, color: 'text-primary' },
                ].map(({ label, href, Icon, color }) => (
                  <a key={label} href={href} className="flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-background-warm bg-white text-xs font-semibold text-dark shadow-card">
                    <Icon className={`h-6 w-6 ${color}`} />
                    {label}
                  </a>
                ))}
              </div>

              <div className="mt-8 hidden sm:flex flex-wrap items-center gap-x-7 gap-y-3">
                {HERO_CHIPS.map(({ Icon, label }) => (
                  <div key={label} className="flex items-center gap-2 text-dark-muted text-sm">
                    <Icon size={20} className="text-dark/70 shrink-0" />
                    {label}
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Photo collage */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="relative hidden sm:block sm:h-[380px] lg:h-[340px]"
              aria-hidden="true"
            >
              {/* The organic mask is declared once here and referenced by the
                  photo's clip-path — an SVG clipPath keeps the wavy silhouette
                  identical at every width, which nested border-radius tricks
                  can't do. */}
              <svg width="0" height="0" className="absolute" aria-hidden="true">
                <defs>
                  <clipPath id="ulaa-contact-blob" clipPathUnits="objectBoundingBox">
                    <path d="M0.055,0.30 C0.095,0.10 0.28,0.015 0.42,0.075 C0.52,0.12 0.60,0.055 0.72,0.045 C0.885,0.03 1,0.14 0.99,0.335 C0.98,0.515 0.94,0.655 0.95,0.80 C0.96,0.93 0.86,1 0.70,0.99 C0.50,0.975 0.30,1 0.18,0.955 C0.04,0.905 0,0.735 0.02,0.555 C0.03,0.44 0.03,0.40 0.055,0.30 Z" />
                  </clipPath>
                </defs>
              </svg>

              <div className="absolute inset-y-0 right-0 left-[18%] sm:left-[22%]">
                <img
                  src={contactImg}
                  alt=""
                  className="w-full h-full object-cover"
                  style={{ clipPath: 'url(#ulaa-contact-blob)' }}
                  loading="eager"
                  fetchPriority="high"
                />
              </div>

              {/* Rotating seal */}
              <motion.div
                className="absolute -top-2 right-0 sm:right-2 w-24 h-24 sm:w-28 sm:h-28"
                animate={{ rotate: 360 }}
                transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
              >
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  <defs>
                    <path
                      id="ulaa-seal-circle"
                      d="M 50,50 m -37,0 a 37,37 0 1,1 74,0 a 37,37 0 1,1 -74,0"
                      fill="none"
                    />
                  </defs>
                  <text className="fill-dark" style={{ fontSize: '12.5px', fontWeight: 500 }}>
                    <textPath href="#ulaa-seal-circle" startOffset="0%" textLength="230" lengthAdjust="spacing">
                      EXPLORE MORE · TOGETHER ·
                    </textPath>
                  </text>
                </svg>
                <span className="absolute inset-0 flex items-center justify-center">
                  <TreePalm size={22} className="text-dark" />
                </span>
              </motion.div>

            </motion.div>
          </div>
        </div>
      </section>
      </div>

      {/* ---------------------------------------------------------------
          Channels + message form
         --------------------------------------------------------------- */}
      <section className="relative isolate bg-white px-4 sm:px-6 lg:px-8 py-6 sm:py-16 lg:py-10">
        <div className="max-w-[84rem] mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12">
            {/* Channels: phones already have these as the buttons at the top. */}
            <motion.div {...fadeUp()} className="hidden sm:block">
              <SectionTitle
                variant="plain"
                align="left"
                size="lg"
                label="Get in touch"
                title="Reach us your way"
                subtitle={
                  <>
                    Choose the channel you're most comfortable with.<br className="hidden sm:block" />
                    We're always happy to help!
                  </>
                }
              />

              <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* WhatsApp */}
                <a
                  href={getWhatsAppLink(WHATSAPP_NUMBER)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col rounded-md border border-background-warm bg-white p-5 lg:p-4 shadow-card hover:shadow-card-hover transition-shadow"
                >
                  <span className="flex h-7 items-center text-primary">
                    <WhatsAppIcon className="h-7 w-7" />
                  </span>
                  <p className="font-display font-bold text-dark mt-4 lg:mt-3">WhatsApp (Fastest)</p>
                  <p className="text-dark-muted text-body mt-1">Chat with us directly</p>
                  <span className="mt-4 lg:mt-2 flex items-end justify-between gap-2">
                    <span className="font-semibold text-dark text-sm break-all">{CONTACT_PHONE_DISPLAY}</span>
                    <ArrowRight size={18} className="shrink-0 text-dark-muted group-hover:text-primary group-hover:translate-x-1 transition-all" />
                  </span>
                </a>

                {/* Email */}
                <a
                  href={`mailto:${EMAIL}`}
                  className="group flex flex-col rounded-md border border-background-warm bg-white p-5 lg:p-4 shadow-card hover:shadow-card-hover transition-shadow"
                >
                  <span className="flex h-7 items-center text-primary">
                    <EnvelopeSimple size={28} />
                  </span>
                  <p className="font-display font-bold text-dark mt-4 lg:mt-3">Email Us</p>
                  <p className="text-dark-muted text-body mt-1">Write to us anytime</p>
                  <span className="mt-4 lg:mt-2 flex items-end justify-between gap-2">
                    <span className="font-semibold text-dark text-sm break-all group-hover:text-primary transition-colors">{EMAIL}</span>
                    <ArrowRight size={18} className="shrink-0 text-dark-muted group-hover:text-primary group-hover:translate-x-1 transition-all" />
                  </span>
                </a>

                {/* Instagram */}
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col rounded-md border border-background-warm bg-white p-5 lg:p-4 shadow-card hover:shadow-card-hover transition-shadow"
                >
                  <span className="flex h-7 items-center text-primary">
                    <Instagram size={28} />
                  </span>
                  <p className="font-display font-bold text-dark mt-4 lg:mt-3">Follow on Instagram</p>
                  <p className="text-dark-muted text-body mt-1">Travel updates & stories</p>
                  <span className="mt-4 lg:mt-2 flex items-end justify-between gap-2">
                    <span className="font-semibold text-dark text-sm group-hover:text-primary transition-colors">@{INSTAGRAM_HANDLE}</span>
                    <ArrowRight size={18} className="shrink-0 text-dark-muted group-hover:text-primary group-hover:translate-x-1 transition-all" />
                  </span>
                </a>

                {/* Based in India — informational, so it's a div, not a link */}
                <div className="flex flex-col rounded-md border border-background-warm bg-white p-5 lg:p-4 shadow-card">
                  <span className="flex h-7 items-center text-primary">
                    <MapPin size={28} />
                  </span>
                  <p className="font-display font-bold text-dark mt-4 lg:mt-3">Based in India</p>
                  <p className="text-dark-muted text-body mt-1">Exploring everywhere</p>
                  <span className="mt-4 lg:mt-2 flex items-end justify-between gap-2">
                    <span className="font-semibold text-dark text-sm">India</span>
                  </span>
                </div>
              </div>

              {/* Honest "no storefront" banner */}
              <div className="mt-6 rounded-md bg-background-warm/70 p-5 sm:p-6 flex flex-col sm:flex-row items-start gap-5">
                <div className="shrink-0">
                  <svg viewBox="0 0 96 34" className="w-24 h-9 text-dark" fill="none" aria-hidden="true">
                    <path
                      d="M2 30 L20 10 L31 22 L44 6 L58 24 L70 14 L94 30"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path d="M62 8 q4 -4 8 0" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                    <path d="M74 12 q4 -4 8 0" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                  </svg>
                  <p className="font-display font-bold text-dark leading-snug mt-2">
                    More than trips,<br />we create memories.
                  </p>
                </div>
                <p className="text-dark-muted text-body leading-relaxed sm:border-l sm:border-dark/10 sm:pl-5">
                  "We don't have a storefront - we run every trip from the road (and from WhatsApp).
                  That's how we keep things personal."
                </p>
              </div>
            </motion.div>

            {/* Message form */}
            <motion.div {...fadeUp(0.1)}>
              <div className="relative overflow-hidden rounded-md bg-white border border-background-warm shadow-warm-lg p-6 sm:p-8 md:p-10">
                {status === 'success' ? (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="relative text-center py-8 sm:py-10"
                  >
                    <motion.div
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                      className="inline-flex"
                    >
                      <CheckCircle size={64} weight="fill" className="text-success-fg mx-auto mb-4" />
                    </motion.div>
                    <h4 className="font-display text-xl sm:text-2xl font-bold text-dark mb-2">Message sent!</h4>
                    <p className="text-dark-muted max-w-sm mx-auto">
                      Thanks for reaching out - we'll get back to you {RESPONSE_TIME}.
                    </p>

                    <div className="mt-6 bg-background-warm/60 rounded-md p-4 text-left max-w-sm mx-auto space-y-2">
                      <p className="text-body font-semibold text-dark">What happens next</p>
                      <p className="text-body text-dark-muted">1. We read every message ourselves - no bots.</p>
                      <p className="text-body text-dark-muted">2. You'll hear back by email or WhatsApp, {RESPONSE_TIME}.</p>
                    </div>

                    <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
                      <Button variant="outline" size="md" onClick={() => setStatus('idle')}>
                        Send another message
                      </Button>
                      <a
                        href={getWhatsAppLink(WHATSAPP_NUMBER)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md font-button font-semibold text-sm text-white bg-primary hover:bg-primary-dark transition-colors min-h-[44px]"
                      >
                        <WhatsAppIcon className="w-4 h-4" />
                        Chat on WhatsApp instead
                      </a>
                    </div>
                  </motion.div>
                ) : (
                  <div className="relative">
                    <SectionTitle
                      variant="plain"
                      as="h3"
                      align="left"
                      size="lg"
                      label="Drop us a line"
                      title="Send us a message"
                      subtitle={`Fill this in and we'll get back to you ${RESPONSE_TIME}.`}
                    />

                    <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
                      <HoneypotField inputRef={honeypotRef} />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="contact-name" className={labelClass}>Full name *</label>
                          <div className="relative">
                            <input
                              id="contact-name"
                              placeholder="Your full name"
                              aria-invalid={!!errors.name}
                              className={inputClass}
                              {...register('name', { required: 'Enter your full name', validate: validateFullName })}
                            />
                          </div>
                          {errors.name && (
                            <p role="alert" className={errorClass}>{errors.name.message}</p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="contact-phone" className={labelClass}>Phone number <span className="text-xs font-normal text-dark-muted/75">Optional</span></label>
                          <div className="relative">
                            <input
                              id="contact-phone"
                              type="tel"
                              placeholder={CONTACT_PHONE_DISPLAY}
                              aria-invalid={!!errors.phone}
                              className={inputClass}
                              {...register('phone', { validate: (value) => validateOptionalPhone(value ?? '') })}
                            />
                          </div>
                          {errors.phone && (
                            <p role="alert" className={errorClass}>{errors.phone.message}</p>
                          )}
                        </div>
                      </div>

                      <div>
                        <label htmlFor="contact-email" className={labelClass}>Email *</label>
                        <div className="relative">
                          <input
                            id="contact-email"
                            type="email"
                            placeholder="you@example.com"
                            aria-invalid={!!errors.email}
                            className={inputClass}
                            {...emailReg}
                            onChange={e => { emailReg.onChange(e); handleEmailInput(e.target.value); }}
                            onBlur={e => { emailReg.onBlur(e); setSuggestionsOpen(false); }}
                            onKeyDown={e => handleSuggestionKeyDown(e, suggestions, suggestionsOpen, activeSuggestion, setActiveSuggestion, selectSuggestion, setSuggestionsOpen, true)}
                            autoComplete="email"
                          />
                          {suggestionsOpen && <KeyboardNavSuggestionDropdown items={suggestions} activeIndex={activeSuggestion} onSelect={selectSuggestion} />}
                        </div>
                        {errors.email && (
                          <p role="alert" className={errorClass}>{errors.email.message}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="contact-message" className={labelClass}>Message *</label>
                        <div className="relative">
                          <textarea
                            id="contact-message"
                            rows={5}
                            placeholder="Tell us about your travel dreams..."
                            maxLength={MESSAGE_SOFT_LIMIT}
                            aria-invalid={!!errors.message}
                            className={`${inputClass} resize-none`}
                            {...register('message', {
                              required: 'Tell us a little about what you need',
                              minLength: { value: 10, message: 'A few more words would help us help you' },
                            })}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-3 mt-1.5">
                          <span>
                            {errors.message && (
                              <p role="alert" className={errorClass}>{errors.message.message}</p>
                            )}
                          </span>
                          <span className="text-xs text-dark-muted/75 shrink-0">
                            {messageLength}/{MESSAGE_SOFT_LIMIT}
                          </span>
                        </div>
                      </div>

                      {status === 'error' && (
                        <div className="flex items-center gap-2 text-danger-fg bg-danger-bg rounded-md p-3">
                          <AlertCircle size={16} />
                          <p className="text-body">{errorMsg}</p>
                        </div>
                      )}

                      <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        fullWidth
                        loading={status === 'loading'}
                        className="relative"
                      >
                        <Send size={18} weight="fill" />
                        Send Message
                        <ArrowRight size={18} className="absolute right-5" />
                      </Button>

                      <p className="flex items-center justify-center gap-1 whitespace-nowrap max-sm:-mx-4 text-[length:min(0.75rem,2.75vw)] sm:gap-1.5 sm:text-xs text-dark-muted/75 pt-1">
                        <LockSimple size={13} className="shrink-0" />
                        We respect your privacy. Your information is safe with us.
                      </p>
                    </form>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------
          Why travel with Ulaa
         --------------------------------------------------------------- */}
      <section className="bg-cream px-4 sm:px-6 lg:px-8 py-8 sm:py-16">
        <div className="max-w-[84rem] mx-auto">
          <motion.div {...fadeUp()}>
            <SectionTitle
              variant="plain"
              align="center"
              size="xl"
              label="The Ulaa difference"
              title="Why Travel with Ulaa?"
              subtitle="Not just trips. A community of like-minded explorers."
            />
          </motion.div>

          <div className="mt-5 sm:mt-12 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            {WHY_ULAA.map(({ icon, title, description }, index) => (
              <motion.div key={title} {...fadeUp(index * 0.08)} className="text-center px-2 max-sm:rounded-2xl max-sm:bg-white max-sm:py-4">
                <div className="mx-auto w-fit">
                  <TripHighlightIconDisplay icon={icon} index={index} size="md" filled />
                </div>
                <h3 className="font-display font-bold text-dark mt-4 lg:mt-3">{title}</h3>
                <p className="text-dark-muted text-body mt-2 leading-relaxed">{description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </Layout>
  );
}
