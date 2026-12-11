'use client';

import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Room, HousekeepingTask, Stay } from '@/lib/types';
import { apiFetch, ApiClientError } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { RoomStatusBadge } from '@/components/ui/RoomStatusBadge';

export function CheckInModal({
  room,
  onClose,
  onSuccess,
}: {
  room: Room | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { showToast } = useToast();
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestCount, setGuestCount] = useState(1);
  const [expectedCheckOutAt, setExpectedCheckOutAt] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!room) return;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(11, 0, 0, 0);
    const localIso = new Date(
      tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000
    )
      .toISOString()
      .slice(0, 16);
    setExpectedCheckOutAt(localIso);
    setGuestName('');
    setGuestPhone('');
    setGuestCount(1);
  }, [room]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room) return;
    setSubmitting(true);
    try {
      await apiFetch('/stays/check-in', {
        method: 'POST',
        body: JSON.stringify({
          roomId: room._id,
          guestName,
          guestPhone,
          guestCount,
          expectedCheckOutAt: expectedCheckOutAt
            ? new Date(expectedCheckOutAt).toISOString()
            : undefined,
        }),
      });
      showToast({
        type: 'success',
        title: `Room ${room.roomNumber} checked in`,
        description: `Guest: ${guestName}`,
      });
      onSuccess();
      onClose();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Check-in failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(room)}
      onClose={onClose}
      title={room ? `Check In — Room ${room.roomNumber}` : 'Check In'}
      subtitle={room ? `${room.type} · ₹${room.ratePerNight.toLocaleString('en-IN')}/night` : ''}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase text-inkMuted">
            Guest Name *
          </label>
          <input
            type="text"
            required
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="e.g. Rajesh & Meena Kapoor"
            className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm focus:border-navy focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Guest Mobile
            </label>
            <input
              type="tel"
              value={guestPhone}
              onChange={(e) => setGuestPhone(e.target.value)}
              placeholder="10-digit mobile"
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm focus:border-navy focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Guests
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={guestCount}
              onChange={(e) => setGuestCount(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm focus:border-navy focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-inkMuted">
            Expected Check-Out (Default 11:00 AM)
          </label>
          <input
            type="datetime-local"
            value={expectedCheckOutAt}
            onChange={(e) => setExpectedCheckOutAt(e.target.value)}
            className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm focus:border-navy focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg bg-[var(--pms-btn-gray)] px-4 text-sm font-medium text-[var(--pms-btn-gray-text)] hover:bg-[var(--pms-btn-gray-hover)] transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-9 rounded-lg bg-[var(--pms-navy)] px-4 text-sm font-semibold text-white hover:bg-[var(--pms-navy-hover)] transition-colors disabled:opacity-60"
          >
            {submitting ? 'Checking In...' : 'Confirm Check In'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function RoomHistoryModal({
  room,
  onClose,
}: {
  room: Room | null;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<{
    room: Room;
    tasks: HousekeepingTask[];
    stays: Stay[];
  } | null>(null);

  useEffect(() => {
    if (!room) {
      setHistory(null);
      return;
    }
    setLoading(true);
    apiFetch<{ room: Room; tasks: HousekeepingTask[]; stays: Stay[] }>(
      `/rooms/${room._id}/history`
    )
      .then(setHistory)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [room]);

  return (
    <Modal
      open={Boolean(room)}
      onClose={onClose}
      title={room ? `Room ${room.roomNumber} — Permanent History` : 'Room History'}
      subtitle={room ? `Floor ${room.floor} · ${room.type}` : ''}
      maxWidth="max-w-3xl"
    >
      {loading ? (
        <div className="py-10 text-center text-sm text-inkMuted">
          Loading room records...
        </div>
      ) : history ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between rounded-md bg-mutedSurface px-4 py-2.5">
            <span className="text-xs font-medium text-ink">Current Status</span>
            <RoomStatusBadge status={history.room.status} />
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-inkMuted mb-2.5">
              Housekeeping Verification History ({history.tasks.length})
            </h3>
            {history.tasks.length === 0 ? (
              <p className="text-xs text-inkMuted">No housekeeping tasks logged yet.</p>
            ) : (
              <div className="space-y-4">
                {history.tasks.map((t) => (
                  <div
                    key={t._id}
                    className="rounded-md border border-borderWarm p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs">
                        <span className="font-semibold text-ink uppercase">
                          {t.status.replace('_', ' ')}
                        </span>
                        <span className="text-inkMuted ml-2">
                          Cycle #{t.submissionCycle} · Staff:{' '}
                          {t.acceptedBy?.name || 'Unassigned'}
                        </span>
                      </div>
                      <span className="text-[11px] text-inkMuted">
                        {t.reviewedAt
                          ? `Reviewed ${new Date(t.reviewedAt).toLocaleString('en-IN')}`
                          : t.submittedAt
                          ? `Submitted ${new Date(t.submittedAt).toLocaleString('en-IN')}`
                          : ''}
                      </span>
                    </div>
                    {t.rejectionReason && (
                      <p className="rounded bg-red-50 px-2.5 py-1.5 text-xs text-red-800">
                        Rejection reason: {t.rejectionReason}
                      </p>
                    )}
                    {t.photos && t.photos.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {t.photos.map((p) => (
                          <a
                            key={p._id}
                            href={p.url}
                            target="_blank"
                            rel="noreferrer"
                            className="group block rounded border border-borderWarm overflow-hidden"
                          >
                            <img
                              src={p.url}
                              alt={p.photoType}
                              className="h-20 w-full object-cover group-hover:opacity-90"
                            />
                            <div className="bg-mutedSurface px-1.5 py-1 text-[10px] font-medium text-ink capitalize truncate">
                              {p.photoType.replace(/_/g, ' ')} · c{p.submissionCycle}
                            </div>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-inkMuted mb-2">
              Recent Stays ({history.stays.length})
            </h3>
            {history.stays.length === 0 ? (
              <p className="text-xs text-inkMuted">No stay history yet.</p>
            ) : (
              <div className="divide-y divide-borderWarm rounded-md border border-borderWarm">
                {history.stays.map((s) => (
                  <div key={s._id} className="flex items-center justify-between px-3 py-2 text-xs">
                    <div>
                      <span className="font-medium text-ink">{s.guestName}</span>
                      <span className="ml-2 text-inkMuted">
                        In: {new Date(s.checkInAt).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                    <span className="text-inkMuted">
                      {s.status === 'active'
                        ? 'Currently staying'
                        : `Out (${s.checkOutType}): ${
                            s.actualCheckOutAt
                              ? new Date(s.actualCheckOutAt).toLocaleString('en-IN')
                              : ''
                          }`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
