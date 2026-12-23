import { useState } from 'react';
import { supabase } from '../services/supabase';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import PasswordInput from '../components/ui/PasswordInput';
import { useToast } from '../components/ui/useToast';
import { MIN_PASSWORD_LENGTH, passwordProblem, isLeakedPassword } from '../utils/passwordRules';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Shown above the fields, e.g. when the person arrived from a reset-password email. */
  intro?: string;
}

const inputClass =
  'w-full px-4 py-3 rounded-md border-2 border-background-warm bg-background font-body text-dark placeholder-dark-muted/75 transition-all duration-200 outline-none focus:border-primary focus:bg-white';

/** Lets whoever is signed in (admin or sales) set a new password. The session
 *  itself is the proof of identity, the same as Supabase's own account page, so
 *  there's no "current password" field: that would mean signing in a second time,
 *  which would knock an admin's authenticator-verified session back down. */
export default function ChangePasswordModal({ isOpen, onClose, intro }: ChangePasswordModalProps) {
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const close = () => {
    if (saving) return;
    setPassword('');
    setConfirm('');
    setError('');
    onClose();
  };

  const validate = (): string => {
    const problem = passwordProblem(password);
    if (problem) return problem;
    if (password !== confirm) return "The two passwords don't match.";
    return '';
  };

  const save = async () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError('');
    if (await isLeakedPassword(password)) {
      setSaving(false);
      setError('That password has appeared in a data leak. Choose a different one.');
      return;
    }
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setSaving(false);
      const msg = updateError.message || '';
      if (/different from the old password/i.test(msg)) {
        setError('Choose a password you have not used before.');
      } else if (/weak|pwned|compromised|easy to guess/i.test(msg)) {
        setError('That password is too easy to guess. Try a longer one.');
      } else if (/aal2|reauth|session/i.test(msg)) {
        setError('Please sign out, sign in again, and then change your password.');
      } else {
        console.error(updateError);
        setError("Couldn't change the password. Please try again.");
      }
      return;
    }
    // A new password should end any other signed-in browsers (a lost laptop, a
    // shared computer). This device stays signed in.
    await supabase.auth.signOut({ scope: 'others' }).catch(() => { /* best effort */ });
    setSaving(false);
    toast.success('Password changed. Other devices have been signed out.');
    setPassword('');
    setConfirm('');
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      title="Change password"
      size="sm"
      footer={
        <div className="flex justify-end gap-2 max-sm:[&>button]:flex-1">
          <Button variant="outline" size="md" onClick={close} disabled={saving}>Cancel</Button>
          <Button variant="primary" size="md" onClick={save} loading={saving}>Save password</Button>
        </div>
      }
    >
      <form
        className="space-y-4"
        onSubmit={e => { e.preventDefault(); void save(); }}
      >
        {intro && <p className="text-sm text-dark-muted">{intro}</p>}
        <div>
          <label htmlFor="cp-new" className="block text-sm font-medium text-dark mb-1">New password</label>
          <PasswordInput
            id="cp-new"
            value={password}
            onChange={v => { setPassword(v); setError(''); }}
            autoComplete="new-password"
            className={inputClass}
            invalid={!!error}
          />
          <p className="text-xs text-dark-muted mt-1">At least {MIN_PASSWORD_LENGTH} characters, with a letter and a number.</p>
        </div>
        <div>
          <label htmlFor="cp-confirm" className="block text-sm font-medium text-dark mb-1">Confirm new password</label>
          <PasswordInput
            id="cp-confirm"
            value={confirm}
            onChange={v => { setConfirm(v); setError(''); }}
            autoComplete="new-password"
            className={inputClass}
            invalid={!!error}
          />
        </div>
        {error && <p role="alert" className="text-sm text-danger-fg bg-danger-bg rounded-md px-3 py-2">{error}</p>}
        {/* Lets Enter submit; the visible buttons live in the modal footer. */}
        <button type="submit" className="hidden" tabIndex={-1} aria-hidden="true" />
      </form>
    </Modal>
  );
}
