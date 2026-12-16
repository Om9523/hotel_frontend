'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, UserCheck, AlertCircle, ChevronDown } from 'lucide-react';
import { useAuth, getHomeRouteForRole } from '@/context/AuthContext';
import { ApiClientError } from '@/lib/api';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

const DEMO_ACCOUNTS = [
  { label: 'Manager', code: 'MGR-001' },
  { label: 'Reception', code: 'REC-001' },
  { label: 'Housekeeping', code: 'HKP-001' },
  { label: 'Kitchen', code: 'KIT-001' },
  { label: 'Super Admin', code: 'SA-001' },
];

export default function LoginPage() {
  const { user, hasPunchedInToday, loading, login } = useAuth();
  const router = useRouter();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [imgError, setImgError] = useState(false);
  const [showDemo, setShowDemo] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      if (user.mustChangePassword) {
        router.replace('/change-password');
      } else {
        router.replace(getHomeRouteForRole(user.role, hasPunchedInToday));
      }
    }
  }, [user, hasPunchedInToday, loading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedUser = await login(identifier, password);
      if (loggedUser.mustChangePassword) {
        router.push('/change-password');
      } else {
        router.push(getHomeRouteForRole(loggedUser.role, loggedUser.hasPunchedInToday));
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Unable to sign in. Please verify your connection.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (code: string) => {
    setIdentifier(code);
    setPassword('RajResidency@123');
    setError('');
  };

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Left Split: Royal Blue Corporate Hospitality Panel */}
      <div className="relative hidden lg:flex lg:w-1/2 overflow-hidden bg-[#244B8F]">
        {!imgError ? (
          <img
            src="https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1600&q=80"
            alt="hotel interior"
            onError={() => setImgError(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-70 animate-ken-burns"
          />
        ) : (
          <div className="absolute inset-0 bg-[#244B8F] animate-ken-burns" />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(36,75,143,0.45) 0%, rgba(25,54,107,0.90) 100%)',
          }}
        />

        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/30 bg-black/25 backdrop-blur-sm text-white font-serif text-lg font-bold">
              R
            </div>
            <span className="text-xs uppercase tracking-[0.2em] text-white/90 font-medium">
              Internal Staff Portal
            </span>
          </div>

          <div className="max-w-md">
            <div className="mb-4 h-0.5 w-12 bg-brass-light" />
            <h1 className="font-serif text-4xl font-semibold tracking-tight text-white leading-tight">
              hotel
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-white/90">
              Calm daily operations workspace for Front Desk, Housekeeping,
              Kitchen, and Management teams.
            </p>
          </div>

          <p className="text-xs text-white/75">
            Authorized staff access only · Role-scoped & audited
          </p>
        </div>
      </div>

      {/* Right Split: Eye-Friendly Porcelain Form */}
      <div className="relative flex w-full lg:w-1/2 flex-col justify-center px-6 py-12 sm:px-12 lg:px-20 bg-canvas">
        <div className="absolute right-6 top-6">
          <ThemeToggle />
        </div>

        <div className="mx-auto w-full max-w-md">
          <div className="mb-7 lg:hidden">
            <p className="text-xs uppercase tracking-[0.18em] text-brass font-semibold">
              Staff Operations Portal
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
              hotel
            </h1>
          </div>

          <div className="animate-card-in rounded-xl border border-borderWarm bg-surface p-7 sm:p-8 shadow-soft">
            <h2 className="font-heading text-2xl font-bold text-ink">
              Welcome back
            </h2>
            <p className="mt-1.5 text-sm text-inkMuted">
              Sign in with your Employee ID, mobile number, or email.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-3 text-sm text-red-700 dark:text-red-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="identifier"
                  className="block text-xs font-semibold uppercase tracking-wide text-inkMuted"
                >
                  Employee ID / Mobile / Email
                </label>
                <div className="relative mt-1.5">
                  <UserCheck className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-inkMuted" />
                  <input
                    id="identifier"
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. MGR-001 or 9820000002"
                    className="w-full rounded-lg border border-borderWarm bg-surface py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-inkMuted/60 focus:border-navy focus:outline-none focus:ring-1 focus:ring-navy"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold uppercase tracking-wide text-inkMuted"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-inkMuted" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-borderWarm bg-surface py-2.5 pl-9 pr-10 text-sm text-ink placeholder:text-inkMuted/60 focus:border-navy focus:outline-none focus:ring-1 focus:ring-navy"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2.5 rounded p-0.5 text-inkMuted hover:text-ink"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-navy px-4 py-3 text-sm font-semibold text-white transition duration-200 hover:bg-navy-hover disabled:opacity-60"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            {/* Quick Demo Fill */}
            <div className="mt-5 border-t border-borderWarm pt-4">
              <button
                type="button"
                onClick={() => setShowDemo((s) => !s)}
                className="flex w-full items-center justify-between text-xs font-medium text-inkMuted hover:text-ink"
              >
                <span>Quick Role Fill (Local Demo)</span>
                <ChevronDown
                  className={`h-4 w-4 transition ${showDemo ? 'rotate-180' : ''}`}
                />
              </button>
              {showDemo && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.code}
                      type="button"
                      onClick={() => fillDemo(acc.code)}
                      className="rounded-md border border-borderWarm bg-mutedSurface px-2.5 py-1 text-xs font-medium text-ink hover:border-navy"
                    >
                      {acc.label} ({acc.code})
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-inkMuted">
            Need a password reset? Contact your Hotel Manager.
          </p>
        </div>
      </div>
    </div>
  );
}
