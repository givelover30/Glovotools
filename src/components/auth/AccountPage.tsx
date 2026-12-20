import { UserCircle } from 'lucide-react';
import { UiButton, UiLoadingState, UiStatusLabel } from '../ui/AppPrimitives.tsx';
import { useAuth } from '../../auth/AuthContext.tsx';

interface AccountPageProps {
  onSignedOut: () => void;
}

const ACCOUNT_TYPE_LABEL: Record<string, string> = {
  personal: 'Personal',
  business: 'Business',
  admin: 'Administrator',
};

export default function AccountPage({ onSignedOut }: AccountPageProps) {
  const { user, profile, signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    onSignedOut();
  };

  // The profile row loads asynchronously right after sign-in; render a loading state
  // instead of flashing default placeholder values (e.g. "Personal") for a user whose
  // real account type hasn't arrived yet.
  if (user && !profile) {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-16 animate-fadeIn">
        <section className="ui-panel p-6 sm:p-8">
          <UiLoadingState rows={3} label="Loading your account..." />
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-16 animate-fadeIn">
      <section className="ui-panel p-6 sm:p-8 space-y-6">
        <header className="space-y-2 border-b border-border-subtle pb-5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-accent">
            <UserCircle className="w-4 h-4" />
            <span>Account</span>
          </div>
          <h1 className="ui-page-title">{profile?.full_name || 'Your account'}</h1>
        </header>

        <dl className="space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <dt className="text-text-secondary">Email</dt>
            <dd className="font-medium">{user?.email}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-text-secondary">Account type</dt>
            <dd>
              <UiStatusLabel tone="accent">
                {ACCOUNT_TYPE_LABEL[profile?.account_type ?? 'personal']}
              </UiStatusLabel>
            </dd>
          </div>
          {profile?.company_name && (
            <div className="flex items-center justify-between">
              <dt className="text-text-secondary">Company</dt>
              <dd className="font-medium">{profile.company_name}</dd>
            </div>
          )}
        </dl>

        <UiButton variant="secondary" className="w-full justify-center" onClick={handleSignOut}>
          Sign out
        </UiButton>
      </section>
    </div>
  );
}
