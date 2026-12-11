'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { HotelSettings } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { TableSkeleton } from '@/components/ui/Feedback';

export default function SettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [form, setForm] = useState<HotelSettings | null>(null);
  const [saving, setSaving] = useState(false);

  const isManager = user?.role === 'manager';

  useEffect(() => {
    apiFetch<HotelSettings>('/settings').then(setForm).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const updated = await apiFetch<HotelSettings>('/settings', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      setForm(updated);
      showToast({
        type: 'success',
        title: 'Hotel settings saved',
        description: 'Check-out schedule and payroll rules updated.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setSaving(false);
    }
  };

  if (!form) {
    return (
      <div className="rounded-lg border border-borderWarm bg-surface">
        <TableSkeleton rows={5} />
      </div>
    );
  }

  return (
    <div className="max-w-2xl rounded-lg border border-borderWarm bg-surface p-6 shadow-card">
      <h2 className="text-base font-semibold text-ink">
        Hotel & Payroll Configuration
      </h2>
      <p className="mt-1 text-xs text-inkMuted">
        Configure default check-out time (used by automated check-out) and monthly salary calculation rules.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase text-inkMuted">
            Hotel Name
          </label>
          <input
            type="text"
            disabled={!isManager}
            value={form.hotelName}
            onChange={(e) => setForm({ ...form, hotelName: e.target.value })}
            className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm disabled:bg-mutedSurface"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Default Check-Out Time (24h)
            </label>
            <input
              type="time"
              disabled={!isManager}
              value={form.defaultCheckOutTime}
              onChange={(e) =>
                setForm({ ...form, defaultCheckOutTime: e.target.value })
              }
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm disabled:bg-mutedSurface"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Default Late Grace Period (Minutes)
            </label>
            <input
              type="number"
              min={0}
              max={120}
              disabled={!isManager}
              value={form.lateGraceMinutes}
              onChange={(e) =>
                setForm({ ...form, lateGraceMinutes: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm disabled:bg-mutedSurface"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Free Late Marks / Month
            </label>
            <input
              type="number"
              min={0}
              disabled={!isManager}
              value={form.lateFreeCount}
              onChange={(e) =>
                setForm({ ...form, lateFreeCount: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm disabled:bg-mutedSurface"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Late Deduction Amount (₹ / extra late)
            </label>
            <input
              type="number"
              min={0}
              disabled={!isManager}
              value={form.lateDeductionAmount}
              onChange={(e) =>
                setForm({ ...form, lateDeductionAmount: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm disabled:bg-mutedSurface"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Overtime Rate (₹ / hour)
            </label>
            <input
              type="number"
              min={0}
              disabled={!isManager}
              value={form.overtimeRatePerHour}
              onChange={(e) =>
                setForm({ ...form, overtimeRatePerHour: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm disabled:bg-mutedSurface"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Standard Shift Hours
            </label>
            <input
              type="number"
              min={1}
              max={16}
              disabled={!isManager}
              value={form.standardShiftHours}
              onChange={(e) =>
                setForm({ ...form, standardShiftHours: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm disabled:bg-mutedSurface"
            />
          </div>
        </div>

        {isManager && (
          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-hover disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
