import { motion } from 'framer-motion';
import type { HTMLMotionProps } from 'framer-motion';

interface ButtonProps extends HTMLMotionProps<'button'> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'dark' | 'outlineDanger' | 'whatsapp';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  loading?: boolean;
  fullWidth?: boolean;
}

const variants = {
  primary: 'bg-primary text-white hover:bg-primary-dark active:bg-primary-dark shadow-warm hover:shadow-warm-lg border-2 border-primary',
  secondary: 'bg-gold-700 text-white hover:bg-gold-800 active:bg-gold-800 shadow-warm hover:shadow-warm-lg border-2 border-gold-700',
  outline: 'bg-transparent text-primary border-2 border-primary hover:bg-primary hover:text-white active:bg-primary active:text-white',
  // Same outline theme as "Not Interested" (border-2, transparent fill,
  // fills solid on hover) but in red — used for urgent/overdue states like
  // the Overdue follow-up CTA, so it reads as "needs attention" rather than
  // the routine amber "secondary" fill non-overdue follow-ups get.
  outlineDanger: 'bg-transparent text-danger-fg border-2 border-danger-fg hover:bg-danger-fg hover:text-white active:bg-danger-fg active:text-white',
  ghost: 'bg-transparent text-dark border-2 border-transparent hover:bg-background-warm active:bg-background-warm',
  // WhatsApp's own green in every theme; dark text stays readable on it.
  whatsapp: 'bg-primary text-white hover:bg-primary-dark active:bg-primary-dark border-2 border-primary',
  dark: 'bg-dark text-white hover:bg-dark-muted active:bg-dark-muted border-2 border-dark',
};

// Mobile always renders at the same 14px font / 44px min-height / 10px-16px
// padding as the "sm" size, regardless of which size prop is passed, so
// every button on small screens has a consistent look and feel. Larger
// sizes only take effect from the sm: breakpoint (tablet/desktop) up.
const sizes = {
  sm: 'px-4 py-2.5 text-sm rounded-md min-h-[44px]',
  md: 'px-4 py-2.5 text-sm rounded-md min-h-[44px] sm:px-6 sm:py-3 sm:text-base sm:min-h-[48px]',
  lg: 'px-4 py-2.5 text-sm rounded-md min-h-[44px] sm:px-8 sm:py-4 sm:text-lg sm:min-h-[56px]',
  xl: 'px-4 py-2.5 text-sm rounded-md min-h-[44px] sm:px-10 sm:py-5 sm:text-xl sm:min-h-[64px]',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  children,
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  return (
    <motion.button
      data-btn={size}
      whileHover={{ scale: disabled || loading ? 1 : 1.02 }}
      whileTap={{ scale: disabled || loading ? 1 : 0.98 }}
      className={`
        inline-flex items-center justify-center gap-2
        font-button font-semibold tracking-wide
        transition-all duration-200 ease-out outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2
        disabled:opacity-60 disabled:cursor-not-allowed
        ${variants[variant]}
        ${sizes[size]}
        ${fullWidth ? 'w-full' : ''}
        ${className}
      `}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <>
          <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" aria-hidden="true" />
          <span>Loading...</span>
        </>
      ) : children}
    </motion.button>
  );
}
