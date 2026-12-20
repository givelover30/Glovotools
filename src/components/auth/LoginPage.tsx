import { useState, type FormEvent } from 'react';
import { LogIn } from 'lucide-react';
import { UiButton, UiInput } from '../ui/AppPrimitives.tsx';
import { useAuth } from '../../auth/AuthContext.tsx';

interface LoginPageProps {
  onNavigateHome: () => void;
  onNavigateRegister: () => void;
  onNavigateForgotPassword: () => void;
  onLoggedIn: () => void;
}

export default function LoginPage({
  onNavigateHome,
  onNavigateRegister,
  onNavigateForgotPassword,
  onLoggedIn,
}: LoginPageProps) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const { error: signInError } = await signIn(email, password);
    setIsSubmitting(false);
    if (signInError) {
      setError(signInError);
      return;
    }
    onLoggedIn();
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-16 animate-fadeIn">
      <section className="ui-panel p-6 sm:p-8 space-y-6">
        <header className="space-y-2 border-b border-border-subtle pb-5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-accent">
            <LogIn className="w-4 h-4" />
            <span>Account</span>
          </div>
          <h1 className="ui-page-title">Sign in</h1>
          <p className="ui-body">All tools stay free to use without an account — sign in only if you want saved favorites and history tied to your account.</p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4">
          <UiInput
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <UiInput
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && (
            <p role="alert" className="text-xs text-status-error font-medium">
              {error}
            </p>
          )}
          <UiButton type="submit" variant="primary" className="w-full justify-center" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </UiButton>
        </form>

        <div className="flex items-center justify-between text-sm">
          <button type="button" onClick={onNavigateForgotPassword} className="text-accent hover:underline">
            Forgot password?
          </button>
          <button type="button" onClick={onNavigateRegister} className="text-accent hover:underline">
            Create an account
          </button>
        </div>

        <button type="button" onClick={onNavigateHome} className="ui-meta hover:underline block mx-auto">
          Continue as guest
        </button>
      </section>
    </div>
  );
}
