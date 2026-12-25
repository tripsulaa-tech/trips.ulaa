import { motion } from 'framer-motion';
import { Plus } from '@phosphor-icons/react';

interface AdminEnquiriesFabProps {
  onAddEnquiry: () => void;
}

// Mobile-only floating "Add Enquiry" button. Desktop uses the inline button
// above the KPI cards (see AdminEnquiries.tsx).
export default function AdminEnquiriesFab({ onAddEnquiry }: AdminEnquiriesFabProps) {
  // Every staff login has the floating bottom bar on phones: sit above it, and drop down when it hides on scroll.
  return (
    <motion.button
      type="button"
      onClick={onAddEnquiry}
      aria-label="Add enquiry"
      whileTap={{ scale: 0.92 }}
      className={`sm:hidden fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] [body.nav-hidden_&]:bottom-6 [body:has([data-pagination])_&]:!bottom-[max(calc(6rem+env(safe-area-inset-bottom)),var(--pager-lift,0px))] right-6 z-[45] w-11 h-11 rounded-full bg-primary border-2 border-primary shadow-warm-lg flex items-center justify-center text-white hover:bg-primary-dark hover:border-primary-dark transition-[bottom,background-color,border-color] duration-300`}
    >
      <Plus size={20} weight="bold" aria-hidden="true" />
    </motion.button>
  );
}
