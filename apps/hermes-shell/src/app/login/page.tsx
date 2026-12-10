'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useAuth } from '@hermes/shared-auth';
import { AuthLayout, ErrorBanner, LoadingSpinner } from '@hermes/ui';

export default function LoginPage() {
  const t = useTranslations('login');
  const { login, error, isLoading } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const displayError = localError ?? error;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLocalError(null);
    setSubmitting(true);
    try {
      await login(username, password);
      router.replace('/');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : t('networkError'));
    } finally {
      setSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <AuthLayout>
        <div className="flex justify-center">
          <LoadingSpinner label={t('loading')} />
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="mb-5 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-hermes-500.png"
              alt="HERMES"
              className="mx-auto h-20 w-20 object-contain"
            />
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {t('tagline')}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-foreground">
                {t('usernameLabel')}
              </label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
                aria-describedby={displayError ? 'login-error' : undefined}
                className="mt-2 block w-full rounded-lg border border-input bg-elevated px-3 py-2 text-base text-foreground placeholder:text-muted-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring"
                style={{ minHeight: '44px' }}
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-foreground">
                {t('passwordLabel')}
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                className="mt-2 block w-full rounded-lg border border-input bg-elevated px-3 py-2 text-base text-foreground placeholder:text-muted-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring"
                style={{ minHeight: '44px' }}
              />
            </div>

            {displayError && (
              <div id="login-error">
                <ErrorBanner message={displayError} />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !username.trim() || !password}
              className="w-full rounded-xl bg-primary px-4 py-3 text-base font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover active:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              style={{ minHeight: '44px' }}
            >
              {submitting ? t('submitting') : t('submit')}
            </button>
          </form>
      </div>
    </AuthLayout>
  );
}
