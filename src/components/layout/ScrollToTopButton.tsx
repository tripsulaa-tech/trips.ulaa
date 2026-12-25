import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUp,
} from '@phosphor-icons/react';

const SHOW_AFTER_PX = 400;

interface ScrollToTopButtonProps {
  /**
   * Overrides the default `left-4 lg:left-6` position.
   */
  leftClass?: string;
}

export default function ScrollToTopButton({ leftClass = 'left-4 lg:left-6' }: ScrollToTopButtonProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => setVisible(window.scrollY > SHOW_AFTER_PX);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Back to top"
          title="Back to top"
          initial={{ opacity: 0, y: 10, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.9 }}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          className={`fixed bottom-28 lg:bottom-6 max-lg:[body:has([data-install-banner])_&]:hidden [body.nav-hidden_&]:max-lg:bottom-6 max-lg:mb-[var(--sticky-bar-lift,0px)] ${leftClass} [body:has([data-pagination])_&]:max-sm:!bottom-[max(7rem,var(--pager-lift,0px))] z-40 w-11 h-11 rounded-full bg-primary border-2 border-primary shadow-warm-lg flex items-center justify-center text-white hover:bg-primary-dark hover:border-primary-dark transition-[bottom,margin,background-color,border-color] duration-300`}
        >
          <ArrowUp size={18} />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
