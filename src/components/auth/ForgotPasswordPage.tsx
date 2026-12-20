import { useState, type FormEvent } from 'react';
import { KeyRound } from 'lucide-react';
import { UiButton, UiInput } from '../ui/AppPrimitives.tsx';
import { useAuth } from '../../auth/AuthContext.tsx';

interface ForgotPasswordPageProps {
  onNavigateLogin: () => void;
}

export default function ForgotPasswordPage({ onNavigateLogin }: ForgotPasswordPageProps) {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const { error: resetError } = await requestPasswordReset(email);
    setIsSubmitting(false);
    if (resetError) {
      setError(resetError);
      return;
    }
    setSent(true);
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-16 animate-fadeIn">
      <section className="ui-panel p-6 sm:p-8 space-y-6">
        <header className="space-y-2 border-b border-border-subtle pb-5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-accent">
            <KeyRound className="w-4 h-4" />
            <span>Account</span>
          </div>
          <h1 className="ui-page-title">Reset your password</h1>
          <p className="ui-body">Enter the email on your account and we'll send a link to reset your password.</p>
        </header>

        {sent ? (
          <p className="ui-body">If an account exists for that email, a reset link has been sent.</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <UiInput
              label="Email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {error && (
              <p role="alert" className="text-xs text-status-error font-medium">
                {error}
              </p>
            )}
            <UiButton type="submit" variant="primary" className="w-full justify-center" disabled={isSubmitting}>
              {isSubmitting ? 'Sending…' : 'Send reset link'}
            </UiButton>
          </form>
        )}

        <button type="button" onClick={onNavigateLogin} className="ui-meta hover:underline block mx-auto">
          Back to sign in
        </button>
      </section>
    </div>
  );
}
