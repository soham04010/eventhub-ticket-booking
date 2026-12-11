import { FormEvent, useState } from 'react';
import { Lock, Mail, Moon, Sun, User as UserIcon } from 'lucide-react';
import { ThemeMode } from '../hooks/useTheme';
import { PassHarborLogo } from './PassHarborLogo';

interface AuthPageProps {
  onLogin: (payload: { email: string; password: string }) => Promise<void> | void;
  onRegister: (payload: {
    name: string;
    email: string;
    password: string;
  }) => Promise<void> | void;
  error?: string | null;
  loading?: boolean;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
}

export function AuthPage({
  onLogin,
  onRegister,
  error,
  loading = false,
  theme = 'light',
  onToggleTheme,
}: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (mode === 'register' && !name.trim()) {
      setValidationError('Please enter your full name.');
      return;
    }

    if (!email.trim()) {
      setValidationError('Please enter a valid email address.');
      return;
    }

    if (mode === 'login') {
      await onLogin({ email: email.trim(), password });
    } else {
      await onRegister({ name: name.trim(), email: email.trim(), password });
    }
  };

  const displayedError = validationError || error;

  const inputClass =
    'min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] py-2.5 pr-4 pl-10 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--color-brand-600)]';

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--surface-canvas)] px-4 py-6 sm:py-12">
      {onToggleTheme && (
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="fixed top-4 right-4 z-20 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] shadow-[var(--shadow-card)] transition hover:text-[var(--text-primary)]"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      )}

      <main
        id="main-content"
        className="relative grid w-full max-w-5xl overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-search-dock)] lg:grid-cols-5"
      >
        <div className="flex flex-col justify-between bg-hero-canopy p-5 text-white sm:p-8 lg:col-span-2 lg:p-10">
          <div>
            <PassHarborLogo onDark />
            <h1 className="mt-4 font-display text-xl font-bold tracking-tight text-white sm:mt-8 sm:text-3xl">
              Discover, reserve, and manage live experiences.
            </h1>
            <p className="mt-2 hidden text-sm leading-relaxed text-blue-100 sm:mt-3 sm:block">
              Browse concerts, tech conferences, championship sports, and theatre shows
              with real-time seat availability and instant ticket confirmation.
            </p>
          </div>

          <p className="mt-6 hidden text-xs text-blue-200 lg:block">
            Protected with JWT authentication and atomic seat reservations.
          </p>
        </div>

        <div className="p-5 sm:p-8 lg:col-span-3 lg:p-10">
          <div className="mb-6 flex rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setValidationError(null);
              }}
              className={`min-h-[44px] flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'login'
                  ? 'bg-[var(--color-brand-800)] text-white shadow'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setValidationError(null);
              }}
              className={`min-h-[44px] flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'register'
                  ? 'bg-[var(--color-brand-800)] text-white shadow'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="font-display text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {mode === 'login'
              ? 'Enter your credentials to access upcoming events and bookings.'
              : 'Join PassHarbor in seconds to start booking tickets.'}
          </p>

          {displayedError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border px-4 py-3 text-sm font-medium"
              style={{
                backgroundColor: 'var(--danger-bg)',
                borderColor: 'var(--danger-border)',
                color: 'var(--danger-text)',
              }}
            >
              {displayedError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon
                    className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className={inputClass}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 min-h-[44px] w-full rounded-xl bg-[var(--color-cta)] py-3 font-display text-sm font-bold text-white shadow-[var(--shadow-cta)] transition hover:bg-[var(--color-cta-hover)] disabled:opacity-60"
            >
              {loading
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Register'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
