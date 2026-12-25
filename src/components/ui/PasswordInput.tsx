import { useState } from 'react';
import { Eye, EyeSlash } from '@phosphor-icons/react';

interface PasswordInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Same classes the plain text inputs in the form use. */
  className: string;
  autoComplete?: string;
  placeholder?: string;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
}

/** A password field with a show/hide (eye) button, so a typo is easy to spot
 *  before saving or signing in. Hidden by default. */
export default function PasswordInput({
  id, value, onChange, className, autoComplete, placeholder, required, invalid, describedBy,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={e => onChange(e.target.value)}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required={required}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={`${className} pr-12`}
      />
      <button
        type="button"
        onClick={() => setVisible(v => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        title={visible ? 'Hide password' : 'Show password'}
        className="outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px] min-w-[44px] sm:min-w-[36px] absolute inset-y-0 right-0 flex items-center justify-center w-12 text-dark-muted hover:text-primary transition-colors"
      >
        {visible ? <EyeSlash size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
      </button>
    </div>
  );
}
