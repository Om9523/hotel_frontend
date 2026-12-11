'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { AttendanceRecord, Employee } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { STAFF_TEXT } from '@/lib/i18n';
import { Clock, CheckCircle2, LogIn, LogOut, ArrowRight } from 'lucide-react';

interface MyAttendanceData {
  employee: Employee;
  shiftDate: string;
  todayRecord: AttendanceRecord | null;
  recent: AttendanceRecord[];
}

export default function StaffPunchPage() {
  const { lang } = useAuth();
  const { showToast } = useToast();
  const t = STAFF_TEXT[lang];

  const [data, setData] = useState<MyAttendanceData | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [submitting, setSubmitting] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await apiFetch<MyAttendanceData>('/attendance/my');
      setData(res);
    } catch {
      // Handled gracefully
    }
  }, []);

  useEffect(() => {
    loadStatus();
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [loadStatus]);

  const getOptionalLocation = (): Promise<{
    lat: number | null;
    lng: number | null;
    label: string;
  }> => {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        return resolve({ lat: null, lng: null, label: '' });
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            label: 'Mobile GPS',
          }),
        () => resolve({ lat: null, lng: null, label: '' }),
        { timeout: 3000 }
      );
    });
  };

  const handlePunch = async (action: 'in' | 'out') => {
    setSubmitting(true);
    try {
      const location = await getOptionalLocation();
      await apiFetch(`/attendance/punch-${action}`, {
        method: 'POST',
        body: JSON.stringify({ location }),
      });
      showToast({
        type: 'success',
        title: action === 'in' ? t.punchIn : t.punchOut,
        description: new Date().toLocaleTimeString('en-IN'),
      });
      await loadStatus();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Punch failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const todayRec = data?.todayRecord;
  const hasPunchedIn = Boolean(todayRec?.punchInAt);
  const hasPunchedOut = Boolean(todayRec?.punchOutAt);

  return (
    <div className="space-y-4">
      {/* Live Clock & Punch Card */}
      <div className="rounded-lg border border-borderWarm bg-surface p-5 text-center shadow-card">
        <p className="text-xs font-semibold uppercase tracking-wider text-inkMuted">
          {now.toLocaleDateString('en-IN', {
            weekday: 'long',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })}
        </p>
        <p className="mt-1 text-4xl font-bold text-navy tabular-nums">
          {now.toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })}
        </p>

        {data?.employee?.shiftId && (
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-mutedSurface px-3 py-1.5 text-xs font-medium text-ink">
            <Clock className="h-3.5 w-3.5 text-navy" />
            <span>
              {t.assignedShift}: {data.employee.shiftId.name} (
              {data.employee.shiftId.startTime}–{data.employee.shiftId.endTime})
            </span>
          </div>
        )}

        <div className="mt-5">
          {!hasPunchedIn && todayRec?.status !== 'on_leave' ? (
            <button
              type="button"
              onClick={() => handlePunch('in')}
              disabled={submitting}
              className="flex w-full min-h-[56px] items-center justify-center gap-2 rounded-lg bg-brass text-base font-semibold text-white hover:bg-brass-light active:scale-[0.99] transition disabled:opacity-60"
            >
              <LogIn className="h-5 w-5" />
              <span>{submitting ? '...' : t.punchIn}</span>
            </button>
          ) : todayRec?.status === 'on_leave' ? (
            <div className="rounded-md bg-blue-50 px-4 py-4 text-sm font-semibold text-blue-800">
              On Approved Leave Today
            </div>
          ) : !hasPunchedOut ? (
            <div className="space-y-3">
              <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
                <p className="font-semibold">
                  {t.punchedInAt}{' '}
                  {todayRec?.punchInAt
                    ? new Date(todayRec.punchInAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : ''}
                  {' · '}
                  {todayRec?.status === 'late' ? t.late : t.onTime}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handlePunch('out')}
                disabled={submitting}
                className="flex w-full min-h-[56px] items-center justify-center gap-2 rounded-md bg-red-700 text-base font-semibold text-white hover:bg-red-800 active:scale-[0.99] disabled:opacity-60"
              >
                <LogOut className="h-5 w-5" />
                <span>{submitting ? '...' : t.punchOut}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-4 text-emerald-900">
              <CheckCircle2 className="h-6 w-6 text-emerald-700" />
              <p className="text-sm font-semibold">{t.shiftCompleted}</p>
              <p className="text-xs tabular-nums">
                In:{' '}
                {todayRec?.punchInAt
                  ? new Date(todayRec.punchInAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : ''}{' '}
                · Out:{' '}
                {todayRec?.punchOutAt
                  ? new Date(todayRec.punchOutAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : ''}{' '}
                ({((todayRec?.workingMinutes || 0) / 60).toFixed(1)}h)
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Recent Attendance History */}
      <div className="rounded-lg border border-borderWarm bg-surface shadow-card">
        <div className="border-b border-borderWarm px-4 py-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-inkMuted">
            {t.recentAttendance}
          </h2>
        </div>
        <div className="divide-y divide-borderWarm">
          {(data?.recent || []).length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-inkMuted">
              No attendance records yet.
            </p>
          ) : (
            data?.recent.map((r) => (
              <div
                key={r._id}
                className="flex items-center justify-between px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-ink tabular-nums">
                    {r.date}
                  </p>
                  <p className="text-inkMuted tabular-nums flex items-center gap-1">
                    <span>
                      {r.punchInAt
                        ? new Date(r.punchInAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </span>
                    <ArrowRight className="h-3 w-3 shrink-0" />
                    <span>
                      {r.punchOutAt
                        ? new Date(r.punchOutAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </span>
                  </p>
                </div>
                <span
                  className={`rounded px-2 py-1 text-[11px] font-semibold uppercase ${
                    r.status === 'on_time'
                      ? 'bg-emerald-50 text-emerald-800'
                      : r.status === 'late'
                      ? 'bg-amber-50 text-amber-800'
                      : r.status === 'on_leave'
                      ? 'bg-blue-50 text-blue-800'
                      : 'bg-red-50 text-red-800'
                  }`}
                >
                  {r.status.replace('_', ' ')}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
