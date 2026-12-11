'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { LeaveRequest } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { STAFF_TEXT } from '@/lib/i18n';
import { ArrowRight } from 'lucide-react';

export default function StaffLeavePage() {
  const { employee, lang, refreshMe } = useAuth();
  const { showToast } = useToast();
  const t = STAFF_TEXT[lang];

  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [form, setForm] = useState({
    fromDate: new Date().toISOString().slice(0, 10),
    toDate: new Date().toISOString().slice(0, 10),
    type: 'casual' as LeaveRequest['type'],
    reason: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadLeaves = useCallback(async () => {
    const data = await apiFetch<LeaveRequest[]>('/leaves');
    setLeaves(data);
  }, []);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/leaves', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      showToast({
        type: 'success',
        title: 'Leave request submitted',
        description: 'Manager has been notified.',
      });
      setForm({ ...form, reason: '' });
      await Promise.all([loadLeaves(), refreshMe()]);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Request failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-lg border border-borderWarm bg-surface px-4 py-3.5 shadow-card">
        <span className="text-xs font-semibold uppercase text-inkMuted">
          {t.leaveBalance}
        </span>
        <span className="text-xl font-bold text-navy tabular-nums">
          {employee?.leaveBalance ?? 0} {t.days}
        </span>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-borderWarm bg-surface p-4 shadow-card space-y-3.5"
      >
        <h2 className="text-sm font-bold text-navy">{t.applyLeave}</h2>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-inkMuted">
              {t.fromDate}
            </label>
            <input
              type="date"
              required
              value={form.fromDate}
              onChange={(e) => setForm({ ...form, fromDate: e.target.value })}
              className="mt-1 w-full min-h-[48px] rounded-md border border-borderWarm px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-inkMuted">
              {t.toDate}
            </label>
            <input
              type="date"
              required
              value={form.toDate}
              onChange={(e) => setForm({ ...form, toDate: e.target.value })}
              className="mt-1 w-full min-h-[48px] rounded-md border border-borderWarm px-3 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-inkMuted">
            {t.leaveType}
          </label>
          <select
            value={form.type}
            onChange={(e) =>
              setForm({ ...form, type: e.target.value as LeaveRequest['type'] })
            }
            className="mt-1 w-full min-h-[48px] rounded-md border border-borderWarm bg-surface px-3 text-sm"
          >
            <option value="casual">Casual (Paid)</option>
            <option value="sick">Sick (Paid)</option>
            <option value="paid">Paid Leave</option>
            <option value="unpaid">Unpaid Leave</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-inkMuted">
            {t.reason}
          </label>
          <textarea
            required
            minLength={5}
            rows={2}
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            className="mt-1 w-full rounded-md border border-borderWarm p-3 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[50px] rounded-md bg-navy text-sm font-semibold text-white hover:bg-navy-hover disabled:opacity-60"
        >
          {submitting ? '...' : t.submitLeave}
        </button>
      </form>

      <div className="rounded-lg border border-borderWarm bg-surface shadow-card">
        <div className="border-b border-borderWarm px-4 py-3">
          <h2 className="text-xs font-semibold uppercase text-inkMuted">
            {t.myLeaves}
          </h2>
        </div>
        <div className="divide-y divide-borderWarm">
          {leaves.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-inkMuted">
              No leave requests yet.
            </p>
          ) : (
            leaves.map((l) => (
              <div key={l._id} className="px-4 py-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink tabular-nums">
                    <span>{l.fromDate}</span>
                    <ArrowRight className="h-3 w-3 text-inkMuted" />
                    <span>{l.toDate}</span>
                    <span>({l.daysCount}d)</span>
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${
                      l.status === 'approved'
                        ? 'bg-emerald-50 text-emerald-800'
                        : l.status === 'rejected'
                        ? 'bg-red-50 text-red-800'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {l.status}
                  </span>
                </div>
                <p className="text-xs text-inkMuted">{l.reason}</p>
                {l.reviewComment && (
                  <p className="text-[11px] text-inkMuted">
                    Manager: {l.reviewComment}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
