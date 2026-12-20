import { useState, type FormEvent } from 'react';
import { UserPlus } from 'lucide-react';
import { UiButton, UiInput, UiSelect } from '../ui/AppPrimitives.tsx';
import { useAuth, type AccountType } from '../../auth/AuthContext.tsx';

interface RegisterPageProps {
  onNavigateHome: () => void;
  onNavigateLogin: () => void;
}

export default function RegisterPage({ onNavigateHome, onNavigateLogin }: RegisterPageProps) {
  const { signUp } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [accountType, setAccountType] = useState<Exclude<AccountType, 'admin'>>('personal');
  const [companyName, setCompanyName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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
    if (accountType === 'business' && !companyName.trim()) {
      setError('Company name is required for a business account.');
      return;
    }

    setIsSubmitting(true);
    const { error: signUpError, needsEmailConfirmation } = await signUp({
      email,
      password,
      fullName,
      accountType,
      companyName: accountType === 'business' ? companyName : undefined,
    });
    setIsSubmitting(false);

    if (signUpError) {
      setError(signUpError);
      return;
    }

    if (needsEmailConfirmation) {
      setSuccessMessage('Account created. Check your email to confirm your address before signing in.');
    } else {
      onNavigateHome();
    }
  };

  if (successMessage) {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-16 animate-fadeIn">
        <section className="ui-panel p-6 sm:p-8 space-y-4 text-center">
          <h1 className="ui-page-title">Almost done</h1>
          <p className="ui-body">{successMessage}</p>
          <UiButton variant="primary" onClick={onNavigateLogin} className="w-full justify-center">
            Go to sign in
          </UiButton>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-16 animate-fadeIn">
      <section className="ui-panel p-6 sm:p-8 space-y-6">
        <header className="space-y-2 border-b border-border-subtle pb-5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-accent">
            <UserPlus className="w-4 h-4" />
            <span>Account</span>
          </div>
          <h1 className="ui-page-title">Create an account</h1>
          <p className="ui-body">No account is ever required to use the tools — this is only for saving favorites and history.</p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4">
          <UiInput label="Full name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          <UiInput
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <UiSelect
            label="Account type"
            value={accountType}
            onChange={(e) => setAccountType(e.target.value as Exclude<AccountType, 'admin'>)}
          >
            <option value="personal">Personal</option>
            <option value="business">Business</option>
          </UiSelect>
          {accountType === 'business' && (
            <UiInput
              label="Company name"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
          )}
          <UiInput
            label="Password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <UiInput
            label="Confirm password"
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
            {isSubmitting ? 'Creating account…' : 'Create account'}
          </UiButton>
        </form>

        <div className="text-center text-sm">
          <button type="button" onClick={onNavigateLogin} className="text-accent hover:underline">
            Already have an account? Sign in
          </button>
        </div>

        <button type="button" onClick={onNavigateHome} className="ui-meta hover:underline block mx-auto">
          Continue as guest
        </button>
      </section>
    </div>
  );
}
