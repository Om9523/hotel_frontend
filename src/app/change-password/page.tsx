'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, AlertCircle } from 'lucide-react';
import { useAuth, getHomeRouteForRole } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { apiFetch, ApiClientError } from '@/lib/api';

export default function ChangePasswordPage() {
  const { user, hasPunchedInToday, loading, refreshMe, logout } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [user, loading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      await refreshMe();
      showToast({
        type: 'success',
        title: 'Password updated',
        description: 'Your account is now ready.',
      });
      if (user) {
        router.replace(getHomeRouteForRole(user.role, hasPunchedInToday));
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Could not update password'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !user) return null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-md rounded-lg border border-borderWarm bg-surface p-7 shadow-card">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-brass-soft text-brass">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-serif text-xl font-semibold text-navy">
              {user.mustChangePassword
                ? 'Set Your New Password'
                : 'Change Password'}
            </h1>
            <p className="text-xs text-inkMuted">
              {user.mustChangePassword
                ? 'First-login security requirement before entering the portal.'
                : `Signed in as ${user.name} (${user.employeeCode})`}
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Current / Temporary Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              New Password
            </label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={logout}
              className="rounded-md border border-borderWarm px-4 py-2.5 text-sm font-medium text-inkMuted hover:bg-mutedSurface"
            >
              Sign Out
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-hover disabled:opacity-60"
            >
              {submitting ? 'Updating...' : 'Save Password & Continue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
