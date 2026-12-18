import { motion } from 'framer-motion';
import { Plus } from '@phosphor-icons/react';
import { usePermissions } from '../../context/useAuth';

interface AdminEnquiriesFabProps {
  onAddEnquiry: () => void;
}

// Mobile-only floating "Add Enquiry" button. Desktop uses the inline button
// above the KPI cards (see AdminEnquiries.tsx).
export default function AdminEnquiriesFab({ onAddEnquiry }: AdminEnquiriesFabProps) {
  // A sales login has a bottom bar on phones: sit above it instead of on top of it.
  const { isSales } = usePermissions();
  return (
    <motion.button
      type="button"
      onClick={onAddEnquiry}
      aria-label="Add enquiry"
      whileTap={{ scale: 0.92 }}
      className={`sm:hidden fixed ${isSales ? 'bottom-[calc(5.5rem+env(safe-area-inset-bottom))]' : 'bottom-6'} right-6 z-[45] w-14 h-14 rounded-full bg-primary border-2 border-primary shadow-warm-lg flex items-center justify-center text-white hover:bg-primary-dark hover:border-primary-dark transition-colors`}
    >
      <Plus size={24} weight="bold" aria-hidden="true" />
    </motion.button>
  );
}
