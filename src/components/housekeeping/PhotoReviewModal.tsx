'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { HousekeepingTask } from '@/lib/types';
import { apiFetch, ApiClientError } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { CheckCircle2, XCircle } from 'lucide-react';

const PHOTO_LABELS: Record<string, string> = {
  washroom: '1. Washroom',
  bed: '2. Bed',
  top_to_bottom: '3. Top to bottom',
  dustbin: '4. Dustbin',
  curtain: '5. Curtain',
};

export function PhotoReviewModal({
  task,
  readOnly = false,
  onClose,
  onReviewed,
}: {
  task: HousekeepingTask | null;
  readOnly?: boolean;
  onClose: () => void;
  onReviewed: () => void;
}) {
  const { showToast } = useToast();
  const [rejectMode, setRejectMode] = useState(false);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleApprove = async () => {
    if (!task) return;
    setSubmitting(true);
    try {
      await apiFetch(`/housekeeping/${task._id}/approve`, { method: 'POST' });
      showToast({
        type: 'success',
        title: `Room ${task.roomId?.roomNumber} approved`,
        description: 'Room status updated to Available.',
      });
      onReviewed();
      onClose();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Approval failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    setSubmitting(true);
    try {
      await apiFetch(`/housekeeping/${task._id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      showToast({
        type: 'info',
        title: `Room ${task.roomId?.roomNumber} returned to housekeeping`,
        description: 'Housekeeper notified with rejection reason.',
      });
      setRejectMode(false);
      setReason('');
      onReviewed();
      onClose();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Rejection failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(task)}
      onClose={() => {
        setRejectMode(false);
        setReason('');
        onClose();
      }}
      title={
        task ? `Photo Review — Room ${task.roomId?.roomNumber}` : 'Photo Review'
      }
      subtitle={
        task
          ? `Cleaned by ${task.acceptedBy?.name || 'Housekeeper'} · Cycle #${task.submissionCycle}`
          : ''
      }
      maxWidth="max-w-4xl"
    >
      {task && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {task.photos.map((photo) => (
              <div
                key={photo._id}
                className="rounded-md border border-borderWarm overflow-hidden bg-mutedSurface/40"
              >
                <a href={photo.url} target="_blank" rel="noreferrer">
                  <img
                    src={photo.url}
                    alt={photo.photoType}
                    className="h-48 w-full object-cover hover:opacity-95"
                  />
                </a>
                <div className="px-3 py-2 flex items-center justify-between bg-surface border-t border-borderWarm">
                  <span className="text-xs font-semibold text-ink">
                    {PHOTO_LABELS[photo.photoType] || photo.photoType}
                  </span>
                  <span className="text-[11px] text-inkMuted">
                    {new Date(photo.capturedAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {!readOnly && task.status === 'submitted' && (
            <div className="border-t border-borderWarm pt-4">
              {!rejectMode ? (
                <div className="flex flex-wrap justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setRejectMode(true)}
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-100"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject with Reason
                  </button>
                  <button
                    type="button"
                    onClick={handleApprove}
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {submitting ? 'Approving...' : 'Approve & Mark Available'}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleReject} className="space-y-3">
                  <label className="block text-xs font-semibold uppercase text-red-800">
                    Rejection Reason (Required)
                  </label>
                  <textarea
                    required
                    minLength={5}
                    rows={2}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Specify what needs re-cleaning (e.g. Washroom mirror smudges, curtain misaligned)"
                    className="w-full rounded-md border border-red-200 px-3 py-2 text-sm focus:border-red-600 focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setRejectMode(false)}
                      className="rounded-md border border-borderWarm px-3.5 py-2 text-xs font-medium text-inkMuted"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-md bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                    >
                      {submitting ? 'Sending...' : 'Confirm Rejection'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
