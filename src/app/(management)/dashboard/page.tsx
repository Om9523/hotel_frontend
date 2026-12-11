'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { apiFetch, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Room, HousekeepingTask, LeaveRequest } from '@/lib/types';
import { FloorRoomMap } from '@/components/rooms/FloorRoomMap';
import { CheckInModal, RoomHistoryModal } from '@/components/rooms/RoomModals';
import { PhotoReviewModal } from '@/components/housekeeping/PhotoReviewModal';
import { ConfirmDialog } from '@/components/ui/Modal';
import { TableSkeleton } from '@/components/ui/Feedback';
import {
  Camera,
  CalendarOff,
  ArrowRight,
  Building2,
  CheckCircle2,
  BedDouble,
  Brush,
  ClipboardCheck,
  Users,
  BarChart3,
} from 'lucide-react';

interface DashboardSummary {
  roomCounts: {
    total: number;
    available: number;
    occupied: number;
    cleaning: number;
    ready: number;
    out_of_order: number;
  };
  activeEmployees: number;
  staffPresentToday: number;
  pendingReviews: HousekeepingTask[];
  pendingLeaves: LeaveRequest[];
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);

  const [checkInRoom, setCheckInRoom] = useState<Room | null>(null);
  const [checkOutRoom, setCheckOutRoom] = useState<Room | null>(null);
  const [checkOutLoading, setCheckOutLoading] = useState(false);
  const [historyRoom, setHistoryRoom] = useState<Room | null>(null);
  const [reviewTask, setReviewTask] = useState<HousekeepingTask | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [sumData, roomsData] = await Promise.all([
        apiFetch<DashboardSummary>('/dashboard/summary'),
        apiFetch<Room[]>('/rooms'),
      ]);
      setSummary(sumData);
      setRooms(roomsData);
    } catch {
      // Handled gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirmCheckOut = async () => {
    if (!checkOutRoom?.currentStayId) return;
    setCheckOutLoading(true);
    try {
      await apiFetch(`/stays/${checkOutRoom.currentStayId._id}/check-out`, {
        method: 'POST',
      });
      showToast({
        type: 'success',
        title: `Room ${checkOutRoom.roomNumber} checked out`,
        description: 'Moved to Cleaning and Housekeeping notified.',
      });
      setCheckOutRoom(null);
      loadData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Check-out failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setCheckOutLoading(false);
    }
  };

  const handleOpenRoomReview = async (room: Room) => {
    if (!room.currentTaskId?._id) return;
    try {
      const fullTask = await apiFetch<HousekeepingTask>(
        `/housekeeping/${room.currentTaskId._id}`
      );
      setReviewTask(fullTask);
    } catch {
      showToast({ type: 'error', title: 'Unable to load task photos' });
    }
  };

  const handleQuickLeaveDecision = async (
    leaveId: string,
    decision: 'approve' | 'reject'
  ) => {
    try {
      await apiFetch(`/leaves/${leaveId}/${decision}`, {
        method: 'POST',
        body: JSON.stringify({ comment: '' }),
      });
      showToast({
        type: 'success',
        title: `Leave request ${decision === 'approve' ? 'approved' : 'rejected'}`,
      });
      loadData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    }
  };

  if (loading || !summary) {
    return (
      <div className="rounded-xl border border-borderWarm bg-surface">
        <TableSkeleton rows={6} />
      </div>
    );
  }

  const isManager = user?.role === 'manager';
  const canOperateStays = user?.role === 'reception' || isManager;

  const kpis = [
    {
      label: 'Total Rooms',
      value: summary.roomCounts.total,
      Icon: Building2,
      iconBg: 'bg-navy-soft text-navy',
      valueColor: 'text-ink',
    },
    {
      label: 'Available',
      value: summary.roomCounts.available,
      Icon: CheckCircle2,
      iconBg: 'bg-brass-soft text-brass',
      valueColor: 'text-[#1E7A60] dark:text-[#5CD3B1]',
    },
    {
      label: 'Occupied',
      value: summary.roomCounts.occupied,
      Icon: BedDouble,
      iconBg: 'bg-rose-500/12 text-rose-600 dark:text-rose-300',
      valueColor: 'text-rose-700 dark:text-rose-300',
    },
    {
      label: 'Cleaning',
      value: summary.roomCounts.cleaning,
      Icon: Brush,
      iconBg: 'bg-amber-500/14 text-amber-700 dark:text-amber-300',
      valueColor: 'text-amber-700 dark:text-amber-300',
    },
    {
      label: 'Ready (Review)',
      value: summary.roomCounts.ready,
      Icon: ClipboardCheck,
      iconBg: 'bg-[#5D82C5]/15 text-[#244B8F] dark:text-[#8FB0EC]',
      valueColor: 'text-navy',
    },
    {
      label: 'Staff Present',
      value: `${summary.staffPresentToday}/${summary.activeEmployees}`,
      Icon: Users,
      iconBg: 'bg-brass-soft text-brass',
      valueColor: 'text-ink',
    },
  ];

  const totalRoomsSafe = Math.max(1, summary.roomCounts.total);
  const occupancyPct = Math.round(
    (summary.roomCounts.occupied / totalRoomsSafe) * 100
  );
  const availablePct = Math.round(
    (summary.roomCounts.available / totalRoomsSafe) * 100
  );
  const floorNumbers = Array.from(new Set(rooms.map((r) => r.floor))).sort(
    (a, b) => a - b
  );

  return (
    <div className="space-y-6">
      {/* 1. Dashboard Cards: Fade In + Slide Up (450ms, subtle stagger) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {kpis.map((item, idx) => {
          const Icon = item.Icon;
          return (
            <div
              key={item.label}
              style={{ animationDelay: `${idx * 45}ms` }}
              className="animate-card-in rounded-xl border border-borderWarm bg-surface px-4 py-4 shadow-card hover:border-navy-secondary/50 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-semibold text-inkMuted">
                  {item.label}
                </p>
                <div className={`rounded-lg p-1.5 ${item.iconBg}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p
                className={`mt-2.5 text-[28px] leading-none font-bold tabular-nums ${item.valueColor}`}
              >
                {item.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* 2. Live Occupancy & Floor Capacity Analytics (Smooth Bar Grow) */}
      <div
        style={{ animationDelay: '180ms' }}
        className="animate-card-in rounded-xl border border-borderWarm bg-surface p-5 shadow-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-navy-soft p-2 text-navy">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-heading text-[15px] font-semibold text-ink">
                Live Hotel Occupancy & Floor Readiness
              </h2>
              <p className="text-xs text-inkMuted">
                {occupancyPct}% occupied · {availablePct}% ready for check-in
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-inkMuted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-navy" /> Occupied
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-brass" /> Available
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-navy-secondary" /> Cleaning / Ready
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {floorNumbers.map((fl) => {
            const flRooms = rooms.filter((r) => r.floor === fl);
            const flTotal = Math.max(1, flRooms.length);
            const flOcc = flRooms.filter((r) => r.status === 'occupied').length;
            const flAvail = flRooms.filter((r) => r.status === 'available').length;
            const flPrep = flRooms.filter((r) =>
              ['cleaning', 'ready'].includes(r.status)
            ).length;

            return (
              <div
                key={fl}
                className="rounded-lg border border-borderWarm bg-canvas/70 px-4 py-3"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-ink mb-2">
                  <span>Floor {fl}</span>
                  <span className="tabular-nums text-inkMuted">
                    {flOcc} occ · {flAvail} avail · {flPrep} turn
                  </span>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-mutedSurface">
                  <div
                    className="animate-bar-grow h-full bg-navy"
                    style={{ width: `${(flOcc / flTotal) * 100}%` }}
                  />
                  <div
                    className="animate-bar-grow h-full bg-brass"
                    style={{
                      width: `${(flAvail / flTotal) * 100}%`,
                      animationDelay: '80ms',
                    }}
                  />
                  <div
                    className="animate-bar-grow h-full bg-navy-secondary"
                    style={{
                      width: `${(flPrep / flTotal) * 100}%`,
                      animationDelay: '160ms',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Manager & Super Admin Queues */}
      {(user?.role === 'manager' || user?.role === 'super_admin') && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Pending Photo Reviews */}
          <div className="rounded-xl border border-borderWarm bg-surface shadow-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-borderWarm bg-navy-soft/60 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-navy/10 p-1.5 text-navy">
                  <Camera className="h-4 w-4" />
                </div>
                <h2 className="font-heading text-[15px] font-semibold text-ink">
                  Pending Photo Reviews ({summary.pendingReviews.length})
                </h2>
              </div>
              <Link
                href="/reviews"
                className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="divide-y divide-borderWarm">
              {summary.pendingReviews.length === 0 ? (
                <p className="px-4 py-7 text-xs text-inkMuted text-center">
                  No rooms awaiting photo review right now.
                </p>
              ) : (
                summary.pendingReviews.slice(0, 5).map((t) => (
                  <div
                    key={t._id}
                    className="flex items-center justify-between px-5 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        Room {t.roomId?.roomNumber}{' '}
                        <span className="text-xs font-normal text-inkMuted">
                          ({t.roomId?.type})
                        </span>
                      </p>
                      <p className="text-xs text-inkMuted">
                        Submitted by {t.acceptedBy?.name || 'Staff'} ·{' '}
                        {t.submittedAt
                          ? new Date(t.submittedAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        apiFetch<HousekeepingTask>(`/housekeeping/${t._id}`).then(
                          setReviewTask
                        )
                      }
                      className="rounded-lg bg-navy px-3 py-1.5 text-xs font-medium text-white hover:bg-navy-hover transition"
                    >
                      {isManager ? 'Inspect 5 Photos' : 'View Photos'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Pending Leave Requests */}
          <div className="rounded-xl border border-borderWarm bg-surface shadow-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-borderWarm bg-brass-soft/80 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-brass/15 p-1.5 text-brass">
                  <CalendarOff className="h-4 w-4" />
                </div>
                <h2 className="font-heading text-[15px] font-semibold text-ink">
                  Pending Leave Requests ({summary.pendingLeaves.length})
                </h2>
              </div>
              <Link
                href="/leaves"
                className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline"
              >
                Manage leaves <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="divide-y divide-borderWarm">
              {summary.pendingLeaves.length === 0 ? (
                <p className="px-4 py-7 text-xs text-inkMuted text-center">
                  No pending leave requests.
                </p>
              ) : (
                summary.pendingLeaves.slice(0, 5).map((l) => (
                  <div
                    key={l._id}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        {l.employeeId?.name}{' '}
                        <span className="text-xs font-normal text-inkMuted capitalize">
                          ({l.employeeId?.department})
                        </span>
                      </p>
                      <p className="text-xs text-inkMuted tabular-nums flex items-center flex-wrap gap-1">
                        <span>{l.fromDate}</span>
                        <ArrowRight className="h-3 w-3 shrink-0" />
                        <span>
                          {l.toDate} ({l.daysCount}d · {l.type}) — {l.reason}
                        </span>
                      </p>
                    </div>
                    {isManager && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickLeaveDecision(l._id, 'reject')}
                          className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-500/20"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickLeaveDecision(l._id, 'approve')}
                          className="rounded-md bg-brass px-2.5 py-1 text-xs font-medium text-white hover:bg-brass-light"
                        >
                          Approve
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Live Floor-Wise Room Map */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-heading text-[16px] font-semibold text-ink">
            Live Floor-Wise Room Map
          </h2>
          <Link
            href="/rooms"
            className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline"
          >
            <span>Open Rooms Directory</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <FloorRoomMap
          rooms={rooms}
          canOperateStays={canOperateStays}
          canReviewPhotos={isManager || user?.role === 'super_admin'}
          onCheckIn={setCheckInRoom}
          onCheckOut={setCheckOutRoom}
          onOpenHistory={setHistoryRoom}
          onOpenReview={handleOpenRoomReview}
        />
      </div>

      <CheckInModal
        room={checkInRoom}
        onClose={() => setCheckInRoom(null)}
        onSuccess={loadData}
      />

      <ConfirmDialog
        open={Boolean(checkOutRoom)}
        onClose={() => setCheckOutRoom(null)}
        onConfirm={handleConfirmCheckOut}
        loading={checkOutLoading}
        title={`Check Out Room ${checkOutRoom?.roomNumber || ''}?`}
        message={`Checking out ${
          checkOutRoom?.currentStayId?.guestName || 'guest'
        } will immediately mark the room as Cleaning and notify Housekeeping.`}
        confirmLabel="Confirm Check Out"
      />

      <RoomHistoryModal
        room={historyRoom}
        onClose={() => setHistoryRoom(null)}
      />

      <PhotoReviewModal
        task={reviewTask}
        readOnly={!isManager}
        onClose={() => setReviewTask(null)}
        onReviewed={loadData}
      />
    </div>
  );
}
