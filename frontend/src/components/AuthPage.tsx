import { FormEvent, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { ErrorDetails, mapErrorCodeToFriendlyMessage } from '../api/client';
import { ThemeMode } from '../hooks/useTheme';
import { PassHarborLogo } from './PassHarborLogo';

export type AuthErrorInput =
  | string
  | { code?: string; message?: string; details?: ErrorDetails }
  | null;

interface AuthFieldErrors {
  name?: string;
  email?: string;
  password?: string;
}

interface AuthPageProps {
  onLogin: (payload: { email: string; password: string }) => Promise<void> | void;
  onRegister: (payload: {
    name: string;
    email: string;
    password: string;
  }) => Promise<void> | void;
  error?: AuthErrorInput;
  onClearError?: () => void;
  loading?: boolean;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  initialMode?: 'login' | 'register';
  redirectTo?: string;
  onModeChange?: (mode: 'login' | 'register') => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateField(
  field: keyof AuthFieldErrors,
  value: string,
  mode: 'login' | 'register'
): string | undefined {
  if (field === 'name') {
    if (mode === 'register' && !value.trim()) {
      return 'Please enter your full name.';
    }
    return undefined;
  }

  if (field === 'email') {
    if (!value.trim() || !EMAIL_REGEX.test(value.trim())) {
      return 'Please enter a valid email address.';
    }
    return undefined;
  }

  if (field === 'password') {
    if (!value) {
      return 'Please enter your password.';
    }
    if (mode === 'register' && value.length < 6) {
      return 'Password must be at least 6 characters long.';
    }
    return undefined;
  }

  return undefined;
}

function resolveServerErrorMessage(error: AuthErrorInput | undefined): string | null {
  if (!error) return null;
  if (typeof error === 'string') return error;
  const code = typeof error.code === 'string' ? error.code : 'UNKNOWN_ERROR';
  const fallback =
    typeof error.message === 'string' && error.message.trim()
      ? error.message
      : 'Authentication failed. Please try again.';
  return mapErrorCodeToFriendlyMessage(code, fallback, error.details ?? null);
}

export function AuthPage({
  onLogin,
  onRegister,
  error = null,
  onClearError,
  loading = false,
  theme = 'light',
  onToggleTheme,
  initialMode = 'login',
  redirectTo = '/',
  onModeChange,
}: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<keyof AuthFieldErrors, boolean>>>({});
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setFieldErrors({});
    setTouched({});
    setShowPassword(false);
    onClearError?.();
    onModeChange?.(nextMode);
  };

  const handleFieldChange = (field: keyof AuthFieldErrors, nextValue: string) => {
    if (field === 'name') setName(nextValue);
    if (field === 'email') setEmail(nextValue);
    if (field === 'password') setPassword(nextValue);
    onClearError?.();

    if (touched[field] || fieldErrors[field]) {
      setFieldErrors((prev) => ({
        ...prev,
        [field]: validateField(field, nextValue, mode),
      }));
    }
  };

  const handleFieldBlur = (field: keyof AuthFieldErrors, currentValue: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setFieldErrors((prev) => ({
      ...prev,
      [field]: validateField(field, currentValue, mode),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const nextErrors: AuthFieldErrors = {
      name: validateField('name', name, mode),
      email: validateField('email', email, mode),
      password: validateField('password', password, mode),
    };

    setTouched({ name: true, email: true, password: true });
    setFieldErrors(nextErrors);

    if (nextErrors.name || nextErrors.email || nextErrors.password) {
      return;
    }

    if (mode === 'login') {
      await onLogin({ email: email.trim(), password });
    } else {
      await onRegister({ name: name.trim(), email: email.trim(), password });
    }
  };

  const serverErrorMessage = resolveServerErrorMessage(error);
  const hasRedirectDestination = Boolean(redirectTo && redirectTo !== '/');

  const getInputClass = (hasError: boolean, extraPaddingRight = 'pr-4') =>
    `min-h-[44px] w-full rounded-xl border bg-[var(--surface-canvas)] py-2.5 ${extraPaddingRight} pl-10 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] transition ${
      hasError
        ? 'border-red-500 focus:border-red-600'
        : 'border-[var(--border-subtle)] focus:border-[var(--color-brand-600)]'
    }`;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center overflow-x-hidden bg-[var(--surface-canvas)] px-4 py-4 sm:py-8">
      {onToggleTheme && (
        <div className="mb-3 flex w-full max-w-5xl items-center justify-end">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] shadow-[var(--shadow-card)] transition hover:text-[var(--text-primary)]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      )}

      <main
        id="main-content"
        className="relative grid w-full max-w-5xl overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-search-dock)] lg:grid-cols-12"
      >
        {/* Left Branded Gradient Panel */}
        <section
          data-testid="auth-brand-panel"
          aria-label="PassHarbor overview"
          className="flex flex-col justify-between bg-hero-canopy p-6 text-white sm:p-8 lg:col-span-5 lg:p-10"
        >
          <div>
            <PassHarborLogo onDark />
            <h1 className="mt-5 font-display text-2xl leading-tight font-bold tracking-tight text-white sm:mt-8 sm:text-3xl">
              Live experiences, reserved with confidence.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-blue-100">
              Browse concerts, conferences, sports, and theatre events with live seat
              inventory and transparent INR pricing.
            </p>

            <ul className="mt-6 space-y-3 border-t border-white/15 pt-5 text-sm text-blue-50">
              <li className="flex items-start gap-2.5">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
                  aria-hidden="true"
                />
                <span>Atomic seat reservation — never overbooked</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300"
                  aria-hidden="true"
                />
                <span>Instant ticket confirmation &amp; digital pass</span>
              </li>
              <li className="flex items-start gap-2.5">
                <RefreshCw
                  className="mt-0.5 h-4 w-4 shrink-0 text-sky-300"
                  aria-hidden="true"
                />
                <span>Free cancellation until the event starts</span>
              </li>
            </ul>
          </div>

          <p className="mt-6 hidden border-t border-white/15 pt-4 text-xs text-blue-200 lg:block">
            Protected with JWT authentication and real-time seat locks.
          </p>
        </section>

        {/* Right Form Panel */}
        <div className="p-6 sm:p-8 lg:col-span-7 lg:p-10">
          {hasRedirectDestination && (
            <div
              className="mb-5 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-secondary)]"
            >
              <ArrowRight
                className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-600)]"
                aria-hidden="true"
              />
              <span>
                {mode === 'login' ? 'Sign in' : 'Register'} to continue to{' '}
                <code className="font-mono font-semibold text-[var(--text-primary)]">
                  {redirectTo}
                </code>
              </span>
            </div>
          )}

          <div className="mb-6 flex rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              aria-pressed={mode === 'login'}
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
              onClick={() => switchMode('register')}
              aria-pressed={mode === 'register'}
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

          {serverErrorMessage && (
            <div
              role="alert"
              className="mt-4 rounded-xl border px-4 py-3 text-sm font-medium"
              style={{
                backgroundColor: 'var(--danger-bg)',
                borderColor: 'var(--danger-border)',
                color: 'var(--danger-text)',
              }}
            >
              {serverErrorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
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
                    autoComplete="name"
                    value={name}
                    onChange={(e) => handleFieldChange('name', e.target.value)}
                    onBlur={() => handleFieldBlur('name', name)}
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? 'auth-name-error' : undefined}
                    placeholder="Alex Rivera"
                    className={getInputClass(Boolean(fieldErrors.name))}
                  />
                </div>
                {fieldErrors.name && (
                  <p
                    id="auth-name-error"
                    role="alert"
                    className="mt-1.5 text-xs font-medium"
                    style={{ color: 'var(--danger-text)' }}
                  >
                    {fieldErrors.name}
                  </p>
                )}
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
                  autoComplete="email"
                  value={email}
                  onChange={(e) => handleFieldChange('email', e.target.value)}
                  onBlur={() => handleFieldBlur('email', email)}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                  placeholder="you@example.com"
                  className={getInputClass(Boolean(fieldErrors.email))}
                />
              </div>
              {fieldErrors.email && (
                <p
                  id="auth-email-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium"
                  style={{ color: 'var(--danger-text)' }}
                >
                  {fieldErrors.email}
                </p>
              )}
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
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => handleFieldChange('password', e.target.value)}
                  onBlur={() => handleFieldBlur('password', password)}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'auth-password-error' : undefined}
                  placeholder="Minimum 6 characters"
                  className={getInputClass(Boolean(fieldErrors.password), 'pr-12')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute top-0 right-0 inline-flex h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p
                  id="auth-password-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium"
                  style={{ color: 'var(--danger-text)' }}
                >
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              aria-busy={loading}
              className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-cta)] py-3 font-display text-sm font-bold text-white shadow-[var(--shadow-cta)] transition hover:bg-[var(--color-cta-hover)] disabled:opacity-60"
            >
              {loading && (
                <Loader2
                  className="h-4 w-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              )}
              <span>
                {loading
                  ? mode === 'login'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Register'}
              </span>
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
