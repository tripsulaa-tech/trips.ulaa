import { motion, useReducedMotion } from 'framer-motion';
import { Question } from '@phosphor-icons/react';
import Layout from '../components/layout/Layout';
import WhoAmIGame from '../components/ui/WhoAmIGame';
import { usePageMeta } from '../hooks/usePageMeta';
import { pageTitle } from '../constants/site';

// The link an admin shares from Admin -> Games -> Play -> Who am I?.
// Opens on the start screen; closing it leaves this tile to start again.
export default function WhoAmIPlayPage() {
  const reduce = useReducedMotion();

  usePageMeta({
    title: pageTitle('Who am I?'),
    description: 'Play Who am I? with your Ulaa trip group: phone on your forehead, your friends give the clues.',
    path: '/play/who-am-i',
  });

  return (
    <Layout>
      <section className="relative overflow-hidden bg-gradient-to-b from-dark via-footer to-neutral-900 text-cream min-h-[70vh]">
        <span className="absolute -top-24 left-1/2 -translate-x-1/2 w-[28rem] h-72 rounded-full bg-primary/35 blur-3xl pointer-events-none" aria-hidden="true" />
        <div className="relative max-w-md mx-auto px-4 sm:px-6 pt-36 pb-16 sm:pt-44 text-center">
          <motion.span
            className="w-16 h-16 mx-auto mb-4 rounded-[22px] bg-gradient-to-br from-gold-300 to-gold text-dark flex items-center justify-center shadow-[0_14px_36px_rgba(200,150,42,0.45)]"
            animate={reduce ? undefined : { y: [0, -6, 0], rotate: [-3, 3, -3] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            aria-hidden="true"
          >
            <Question size={36} weight="duotone" />
          </motion.span>
          <h1 className="font-display text-4xl font-extrabold text-white">Who am I?</h1>
          <p className="mt-3 mb-8 text-cream/70 text-sm">Phone on your forehead. Your friends give the clues.</p>
          <WhoAmIGame tripSlug="" tripTitle="Ulaa" defaultOpen />
        </div>
      </section>
    </Layout>
  );
}
