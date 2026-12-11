import { FormEvent, useState } from 'react';
import { Lock, Mail, Ticket, User as UserIcon } from 'lucide-react';

interface AuthPageProps {
  onLogin: (payload: { email: string; password: string }) => Promise<void> | void;
  onRegister: (payload: {
    name: string;
    email: string;
    password: string;
  }) => Promise<void> | void;
  error?: string | null;
  loading?: boolean;
}

export function AuthPage({
  onLogin,
  onRegister,
  error,
  loading = false,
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

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-x-hidden bg-slate-950 px-4 py-8 sm:py-12">
      <div className="pointer-events-none absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-indigo-600/15 blur-3xl" />

      <main
        id="main-content"
        className="relative grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/90 shadow-2xl lg:grid-cols-5"
      >
        <div className="flex flex-col justify-between border-b border-slate-800 bg-gradient-to-br from-indigo-950/60 via-slate-900 to-slate-900 p-5 sm:p-8 lg:col-span-2 lg:border-r lg:border-b-0 lg:p-10">
          <div>
            <div className="inline-flex items-center gap-2.5 rounded-2xl border border-indigo-400/30 bg-indigo-600/20 px-3.5 py-2 text-indigo-200">
              <Ticket className="h-5 w-5" aria-hidden="true" />
              <span className="font-semibold tracking-wide">EventPulse</span>
            </div>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-white sm:mt-8 sm:text-3xl">
              Discover, reserve, and manage live experiences.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Browse concerts, tech conferences, championship sports, and theatre shows
              with real-time seat availability and instant ticket confirmation.
            </p>
          </div>

          <p className="mt-6 hidden text-xs text-slate-400 lg:block">
            Protected with JWT authentication and atomic seat reservations.
          </p>
        </div>

        <div className="p-5 sm:p-8 lg:col-span-3 lg:p-10">
          <div className="mb-6 flex rounded-xl border border-slate-800 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setValidationError(null);
              }}
              className={`min-h-[44px] flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'login'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-300 hover:text-white'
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
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="text-xl font-bold text-white sm:text-2xl">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            {mode === 'login'
              ? 'Enter your credentials to access upcoming events and bookings.'
              : 'Join EventPulse in seconds to start booking tickets.'}
          </p>

          {displayedError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-100"
            >
              {displayedError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
                >
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon
                    className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-400 focus:border-indigo-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-400 focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-slate-400"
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
                  className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-400 focus:border-indigo-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 min-h-[44px] w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500 disabled:opacity-60"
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
