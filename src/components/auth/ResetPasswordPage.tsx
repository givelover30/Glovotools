import { useState, type FormEvent } from 'react';
import { KeyRound } from 'lucide-react';
import { UiButton, UiInput } from '../ui/AppPrimitives.tsx';
import { useAuth } from '../../auth/AuthContext.tsx';

interface ResetPasswordPageProps {
  onDone: () => void;
}

export default function ResetPasswordPage({ onDone }: ResetPasswordPageProps) {
  const { updatePassword, session } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setIsSubmitting(true);
    const { error: updateError } = await updatePassword(password);
    setIsSubmitting(false);

    if (updateError) {
      setError(updateError);
      return;
    }
    onDone();
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-16 animate-fadeIn">
      <section className="ui-panel p-6 sm:p-8 space-y-6">
        <header className="space-y-2 border-b border-border-subtle pb-5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-accent">
            <KeyRound className="w-4 h-4" />
            <span>Account</span>
          </div>
          <h1 className="ui-page-title">Set a new password</h1>
        </header>

        {!session ? (
          <p className="ui-body">
            This link is invalid or has expired. Request a new password reset link and try again.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <UiInput
              label="New password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <UiInput
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            {error && (
              <p role="alert" className="text-xs text-status-error font-medium">
                {error}
              </p>
            )}
            <UiButton type="submit" variant="primary" className="w-full justify-center" disabled={isSubmitting}>
              {isSubmitting ? 'Updating…' : 'Update password'}
            </UiButton>
          </form>
        )}
      </section>
    </div>
  );
}
