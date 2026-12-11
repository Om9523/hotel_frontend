'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { LeaveRequest } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton, EmptyState } from '@/components/ui/Feedback';
import { ArrowRight } from 'lucide-react';

const LEAVE_BADGE: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rejected: 'bg-red-50 text-red-800 border-red-200',
};

export default function LeavesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [decisionTarget, setDecisionTarget] = useState<{
    leave: LeaveRequest;
    action: 'approve' | 'reject';
  } | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isManager = user?.role === 'manager';

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const q = statusFilter ? `?status=${statusFilter}` : '';
      const data = await apiFetch<LeaveRequest[]>(`/leaves${q}`);
      setLeaves(data);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const handleDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget) return;
    setSubmitting(true);
    try {
      await apiFetch(
        `/leaves/${decisionTarget.leave._id}/${decisionTarget.action}`,
        {
          method: 'POST',
          body: JSON.stringify({ comment }),
        }
      );
      showToast({
        type: 'success',
        title: `Leave ${
          decisionTarget.action === 'approve' ? 'approved' : 'rejected'
        }`,
        description: 'Employee notified and balance/attendance updated.',
      });
      setDecisionTarget(null);
      setComment('');
      loadLeaves();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-borderWarm bg-surface p-3 shadow-card">
        {['', 'pending', 'approved', 'rejected'].map((s) => (
          <button
            key={s || 'all'}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold capitalize ${
              statusFilter === s
                ? 'bg-navy text-white'
                : 'bg-mutedSurface text-inkMuted'
            }`}
          >
            {s || 'All Requests'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-lg border border-borderWarm bg-surface">
          <TableSkeleton rows={5} />
        </div>
      ) : leaves.length === 0 ? (
        <EmptyState title="No leave requests found" />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-borderWarm bg-surface shadow-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-borderWarm bg-mutedSurface text-xs font-semibold uppercase text-inkMuted">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Days</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Status</th>
                {isManager && <th className="px-4 py-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {leaves.map((l) => (
                <tr key={l._id} className="hover:bg-mutedSurface/40">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">
                      {l.employeeId?.name}
                    </p>
                    <p className="text-xs text-inkMuted capitalize">
                      {l.employeeId?.department} · Bal: {l.employeeId?.leaveBalance}d
                    </p>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-xs text-ink">
                    <span className="inline-flex items-center gap-1">
                      <span>{l.fromDate}</span>
                      <ArrowRight className="h-3 w-3 text-inkMuted" />
                      <span>{l.toDate}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3 tabular-nums font-medium text-ink">
                    {l.daysCount}
                  </td>
                  <td className="px-4 py-3 capitalize text-xs text-ink">
                    {l.type}
                  </td>
                  <td className="px-4 py-3 text-xs text-inkMuted max-w-xs">
                    {l.reason}
                    {l.reviewComment && (
                      <p className="mt-0.5 text-[11px] text-inkMuted">
                        Note: {l.reviewComment}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded border px-2 py-0.5 text-xs font-medium capitalize ${
                        LEAVE_BADGE[l.status] || ''
                      }`}
                    >
                      {l.status}
                    </span>
                  </td>
                  {isManager && (
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      {l.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setDecisionTarget({ leave: l, action: 'reject' })
                            }
                            className="rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDecisionTarget({ leave: l, action: 'approve' })
                            }
                            className="rounded bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800"
                          >
                            Approve
                          </button>
                        </>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(decisionTarget)}
        onClose={() => {
          setDecisionTarget(null);
          setComment('');
        }}
        title={
          decisionTarget?.action === 'approve'
            ? 'Approve Leave Request'
            : 'Reject Leave Request'
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleDecision} className="space-y-4">
          <p className="text-xs text-inkMuted">
            {decisionTarget?.leave.employeeId?.name} —{' '}
            {decisionTarget?.leave.daysCount} day(s) ({decisionTarget?.leave.type})
          </p>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Comment (Optional)
            </label>
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Optional note for the employee"
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDecisionTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`rounded-md px-4 py-2 text-sm font-semibold text-white ${
                decisionTarget?.action === 'approve'
                  ? 'bg-emerald-700 hover:bg-emerald-800'
                  : 'bg-red-700 hover:bg-red-800'
              }`}
            >
              {submitting
                ? 'Processing...'
                : decisionTarget?.action === 'approve'
                ? 'Confirm Approve'
                : 'Confirm Reject'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
