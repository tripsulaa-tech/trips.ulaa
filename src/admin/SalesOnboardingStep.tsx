import { useEffect, useState } from 'react';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/useAuth';
import { clearPasswordResetFlag } from '../context/passwordReset';
import Button from '../components/ui/Button';
import PasswordInput from '../components/ui/PasswordInput';
import { FORM_INPUT_CLASS as inputClass } from '../constants/formStyles';
import { isValidAadhaar } from '../utils/aadhaar';
import { MIN_PASSWORD_LENGTH, passwordProblem, isLeakedPassword } from '../utils/passwordRules';

/** First sign-in of a new salesperson: password and personal details. */
export default function SalesOnboardingStep() {
  const { signOut, completeMfa } = useAuth();
  const [form, setForm] = useState({ password: '', confirm: '', phone: '', address: '', aadhaar: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');

  useEffect(() => {
    void supabase.rpc('my_sales_name').then(({ data }) => setName((data as string | null) ?? ''));
  }, []);

  const set = (key: keyof typeof form) => (value: string) => {
    setForm(f => ({ ...f, [key]: value }));
    setError('');
  };

  const phone = form.phone.replace(/[\s-]/g, '').replace(/^\+91/, '');
  const aadhaar = form.aadhaar.replace(/\s/g, '');

  const validate = (): string => {
    if (!/^[6-9]\d{9}$/.test(phone)) return 'Enter a valid 10-digit mobile number.';
    if (form.address.trim().length < 10) return 'Enter your full address.';
    if (!isValidAadhaar(aadhaar)) return "That Aadhaar number isn't valid. Please check all 12 digits.";
    const weak = passwordProblem(form.password);
    if (weak) return weak;
    if (form.password !== form.confirm) return "The two passwords don't match.";
    return '';
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = validate();
    if (problem) return setError(problem);
    setSaving(true);
    setError('');
    if (await isLeakedPassword(form.password)) {
      setSaving(false);
      return setError('That password has appeared in a data leak. Choose a different one.');
    }
    const { error: passwordError } = await supabase.auth.updateUser({ password: form.password });
    // The temporary password the admin chose must not be kept.
    if (passwordError) {
      setSaving(false);
      if (/different from the old password/i.test(passwordError.message)) {
        return setError('Choose a password different from your current one.');
      }
      return setError(/weak|pwned|compromised|easy to guess/i.test(passwordError.message)
        ? 'That password is too easy to guess. Try a longer one.'
        : "Couldn't save the password. Please try again.");
    }
    const { error: saveError } = await supabase.rpc('complete_sales_onboarding', {
      p_phone: phone,
      p_address: form.address.trim(),
      p_aadhaar_last4: aadhaar.slice(-4),
    });
    if (saveError) {
      console.error(saveError);
      setSaving(false);
      return setError("Couldn't save your details. Please try again.");
    }
    clearPasswordResetFlag();
    await completeMfa();
  };

  const label = 'block text-sm font-medium text-dark mb-1';

  return (
    <div className="bg-white rounded-lg shadow-warm-lg p-8">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <p className="text-sm text-dark-muted">Welcome{name && `, ${name}`}! Set up your account once to get started.</p>
        <div>
          <label htmlFor="so-phone" className={label}>Mobile number</label>
          <input id="so-phone" type="tel" autoComplete="tel" value={form.phone}
            onChange={e => set('phone')(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="so-address" className={label}>Address</label>
          <textarea id="so-address" rows={3} maxLength={500} autoComplete="street-address" value={form.address}
            onChange={e => set('address')(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="so-aadhaar" className={label}>Aadhaar number</label>
          <input id="so-aadhaar" inputMode="numeric" autoComplete="off" maxLength={14} value={form.aadhaar}
            onChange={e => set('aadhaar')(e.target.value)} className={inputClass} />
          <p className="text-xs text-dark-muted mt-1">Only the last 4 digits are saved.</p>
        </div>
        <div>
          <label htmlFor="so-password" className={label}>New password</label>
          <PasswordInput id="so-password" value={form.password} onChange={set('password')}
            autoComplete="new-password" className={inputClass} />
          <p className="text-xs text-dark-muted mt-1">At least {MIN_PASSWORD_LENGTH} characters, with a letter and a number.</p>
        </div>
        <div>
          <label htmlFor="so-confirm" className={label}>Confirm password</label>
          <PasswordInput id="so-confirm" value={form.confirm} onChange={set('confirm')}
            autoComplete="new-password" className={inputClass} />
        </div>
        {error && <p role="alert" className="text-sm text-danger-fg bg-danger-bg rounded-md p-3">{error}</p>}
        <Button type="submit" variant="primary" size="lg" fullWidth loading={saving}>Finish setup</Button>
        <p className="text-center">
          <button type="button" onClick={() => void signOut()}
            className="text-sm text-primary underline underline-offset-2 hover:text-primary-dark min-h-[44px] sm:min-h-[36px] outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1">
            Sign out
          </button>
        </p>
      </form>
    </div>
  );
}
