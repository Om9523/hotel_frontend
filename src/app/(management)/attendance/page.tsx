'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { AttendanceRecord, Employee } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton, EmptyState } from '@/components/ui/Feedback';
import {
  Edit2,
  Camera,
  MapPin,
  Users,
  UserCheck,
  UserX,
  Clock,
  CalendarOff,
  ExternalLink,
} from 'lucide-react';

interface MonthlyRow {
  employee: Employee;
  stats: {
    onTime: number;
    late: number;
    absent: number;
    onLeave: number;
    totalWorkingHours: number;
    totalOvertimeHours: number;
  };
}

interface TodayOverviewResponse {
  date: string;
  stats: {
    totalStaff: number;
    presentCount: number;
    onTimeCount: number;
    lateCount: number;
    onLeaveCount: number;
    notPunchedInCount: number;
  };
  presentRecords: AttendanceRecord[];
  notPunchedIn: Employee[];
}

function resolveMediaUrl(url?: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const rawBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
  const origin = rawBase.replace(/\/api\/?$/, '');
  return `${origin}${url.startsWith('/') ? url : `/${url}`}`;
}

function formatCoordsLink(loc?: { lat?: number | null; lng?: number | null }): string | null {
  if (loc && typeof loc.lat === 'number' && typeof loc.lng === 'number') {
    return `https://maps.google.com/?q=${loc.lat},${loc.lng}`;
  }
  return null;
}

const STATUS_BADGE: Record<string, string> = {
  on_time: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  late: 'bg-amber-50 text-amber-800 border-amber-200',
  absent: 'bg-red-50 text-red-800 border-red-200',
  on_leave: 'bg-blue-50 text-blue-800 border-blue-200',
};

export default function AttendancePage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'today' | 'daily' | 'monthly'>('today');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const [todayOverview, setTodayOverview] = useState<TodayOverviewResponse | null>(null);
  const [dailyRecords, setDailyRecords] = useState<AttendanceRecord[]>([]);
  const [monthlySummary, setMonthlySummary] = useState<MonthlyRow[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [photoPreviewRecord, setPhotoPreviewRecord] = useState<AttendanceRecord | null>(null);

  const [correctModalOpen, setCorrectModalOpen] = useState(false);
  const [corrForm, setCorrForm] = useState({
    employeeId: '',
    date: new Date().toISOString().slice(0, 10),
    status: 'on_time' as AttendanceRecord['status'],
    punchInAt: '',
    punchOutAt: '',
    reason: '',
  });
  const [saving, setSaving] = useState(false);

  const isManager = user?.role === 'manager';

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [empList, todayData, daily, monthly] = await Promise.all([
        apiFetch<Employee[]>('/employees'),
        apiFetch<TodayOverviewResponse>(`/attendance/today?date=${date}`),
        apiFetch<AttendanceRecord[]>(`/attendance?date=${date}`),
        apiFetch<{ month: string; summary: MonthlyRow[] }>(
          `/attendance/monthly?month=${month}`
        ),
      ]);
      setEmployees(empList);
      setTodayOverview(todayData);
      setDailyRecords(daily);
      setMonthlySummary(monthly.summary);
    } finally {
      setLoading(false);
    }
  }, [date, month]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCorrection = (rec?: AttendanceRecord, presetEmpId?: string, presetStatus?: AttendanceRecord['status']) => {
    setCorrForm({
      employeeId: rec?.employeeId?._id || presetEmpId || employees[0]?._id || '',
      date: rec?.date || date,
      status: rec?.status || presetStatus || 'on_time',
      punchInAt: rec?.punchInAt ? rec.punchInAt.slice(0, 16) : '',
      punchOutAt: rec?.punchOutAt ? rec.punchOutAt.slice(0, 16) : '',
      reason: '',
    });
    setCorrectModalOpen(true);
  };

  const handleCorrectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/attendance/correct', {
        method: 'PUT',
        body: JSON.stringify({
          employeeId: corrForm.employeeId,
          date: corrForm.date,
          status: corrForm.status,
          punchInAt: corrForm.punchInAt
            ? new Date(corrForm.punchInAt).toISOString()
            : null,
          punchOutAt: corrForm.punchOutAt
            ? new Date(corrForm.punchOutAt).toISOString()
            : null,
          reason: corrForm.reason,
        }),
      });
      showToast({
        type: 'success',
        title: 'Attendance record updated',
        description: 'Correction logged in Audit Log.',
      });
      setCorrectModalOpen(false);
      loadData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Correction failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-borderWarm bg-surface p-3.5 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('today')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold ${
              tab === 'today'
                ? 'bg-navy text-white'
                : 'bg-mutedSurface text-inkMuted'
            }`}
          >
            Today Overview
          </button>
          <button
            type="button"
            onClick={() => setTab('daily')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold ${
              tab === 'daily'
                ? 'bg-navy text-white'
                : 'bg-mutedSurface text-inkMuted'
            }`}
          >
            Daily Log
          </button>
          <button
            type="button"
            onClick={() => setTab('monthly')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold ${
              tab === 'monthly'
                ? 'bg-navy text-white'
                : 'bg-mutedSurface text-inkMuted'
            }`}
          >
            Monthly Summary
          </button>

          {tab !== 'monthly' ? (
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="ml-2 rounded-md border border-borderWarm px-3 py-1.5 text-xs"
            />
          ) : (
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="ml-2 rounded-md border border-borderWarm px-3 py-1.5 text-xs"
            />
          )}
        </div>

        {isManager && (
          <button
            type="button"
            onClick={() => openCorrection()}
            className="inline-flex items-center gap-1.5 rounded-md bg-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-hover"
          >
            <Edit2 className="h-3.5 w-3.5" />
            Manual Attendance Entry / Correction
          </button>
        )}
      </div>

      {loading ? (
        <div className="rounded-lg border border-borderWarm bg-surface">
          <TableSkeleton rows={6} />
        </div>
      ) : tab === 'today' && todayOverview ? (
        <div className="space-y-4">
          {/* Today Summary Metrics */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-lg border border-borderWarm bg-surface p-3.5 shadow-card">
              <div className="flex items-center justify-between text-xs text-inkMuted">
                <span>Total Active Staff</span>
                <Users className="h-4 w-4 text-navy" />
              </div>
              <p className="mt-1 text-2xl font-bold text-navy tabular-nums">
                {todayOverview.stats.totalStaff}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5 shadow-card">
              <div className="flex items-center justify-between text-xs text-emerald-800">
                <span>Came Today</span>
                <UserCheck className="h-4 w-4 text-emerald-700" />
              </div>
              <p className="mt-1 text-2xl font-bold text-emerald-800 tabular-nums">
                {todayOverview.stats.presentCount}
              </p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3.5 shadow-card">
              <div className="flex items-center justify-between text-xs text-amber-800">
                <span>Late</span>
                <Clock className="h-4 w-4 text-amber-700" />
              </div>
              <p className="mt-1 text-2xl font-bold text-amber-800 tabular-nums">
                {todayOverview.stats.lateCount}
              </p>
            </div>
            <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3.5 shadow-card">
              <div className="flex items-center justify-between text-xs text-blue-800">
                <span>On Leave</span>
                <CalendarOff className="h-4 w-4 text-blue-700" />
              </div>
              <p className="mt-1 text-2xl font-bold text-blue-800 tabular-nums">
                {todayOverview.stats.onLeaveCount}
              </p>
            </div>
            <div className="rounded-lg border border-red-200 bg-red-50/60 p-3.5 shadow-card">
              <div className="flex items-center justify-between text-xs text-red-800">
                <span>Not Punched In</span>
                <UserX className="h-4 w-4 text-red-700" />
              </div>
              <p className="mt-1 text-2xl font-bold text-red-800 tabular-nums">
                {todayOverview.stats.notPunchedInCount}
              </p>
            </div>
          </div>

          {/* Present / Punched In Staff with Photo & Location */}
          <div className="rounded-lg border border-borderWarm bg-surface shadow-card">
            <div className="flex items-center justify-between border-b border-borderWarm px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-navy">
                  Punched In / Marked Today ({todayOverview.presentRecords.length})
                </h2>
                <p className="text-xs text-inkMuted">
                  Click any selfie thumbnail to inspect photo & GPS location details.
                </p>
              </div>
            </div>
            {todayOverview.presentRecords.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title={`No staff punched in for ${date}`}
                  description="Punches appear here automatically with selfie and GPS location."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-borderWarm bg-mutedSurface text-xs font-semibold uppercase text-inkMuted">
                    <tr>
                      <th className="px-4 py-2.5">Photo</th>
                      <th className="px-4 py-2.5">Staff</th>
                      <th className="px-4 py-2.5">Dept & Shift</th>
                      <th className="px-4 py-2.5">Punch In / Out</th>
                      <th className="px-4 py-2.5">GPS Location</th>
                      <th className="px-4 py-2.5">Status</th>
                      {isManager && <th className="px-4 py-2.5 text-right">Edit</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-borderWarm">
                    {todayOverview.presentRecords.map((r) => {
                      const mapHref = formatCoordsLink(r.punchInLocation);
                      const outMapHref = formatCoordsLink(r.punchOutLocation);
                      const photoSrc = resolveMediaUrl(r.punchInPhotoUrl);
                      const outPhotoSrc = resolveMediaUrl(r.punchOutPhotoUrl);
                      return (
                        <tr key={r._id} className="hover:bg-mutedSurface/40">
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-1.5">
                              {photoSrc ? (
                                <button
                                  type="button"
                                  onClick={() => setPhotoPreviewRecord(r)}
                                  className="group relative h-11 w-11 overflow-hidden rounded-md border border-borderWarm bg-mutedSurface"
                                  title="Punch-In selfie & location"
                                >
                                  <img
                                    src={photoSrc}
                                    alt={r.employeeId?.name || 'Punch In'}
                                    className="h-full w-full object-cover transition group-hover:scale-105"
                                  />
                                  <span className="absolute bottom-0 left-0 right-0 bg-black/60 text-[9px] font-semibold text-white text-center">
                                    IN
                                  </span>
                                </button>
                              ) : (
                                <span className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-dashed border-borderWarm text-[10px] text-inkMuted">
                                  <Camera className="h-4 w-4" />
                                </span>
                              )}
                              {outPhotoSrc && (
                                <button
                                  type="button"
                                  onClick={() => setPhotoPreviewRecord(r)}
                                  className="group relative h-11 w-11 overflow-hidden rounded-md border border-borderWarm bg-mutedSurface"
                                  title="Punch-Out selfie & location"
                                >
                                  <img
                                    src={outPhotoSrc}
                                    alt={`${r.employeeId?.name || 'Staff'} Out`}
                                    className="h-full w-full object-cover transition group-hover:scale-105"
                                  />
                                  <span className="absolute bottom-0 left-0 right-0 bg-red-800/80 text-[9px] font-semibold text-white text-center">
                                    OUT
                                  </span>
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-ink">
                              {r.employeeId?.name}
                            </p>
                            <p className="font-mono text-[11px] text-inkMuted">
                              {r.employeeId?.employeeCode}
                            </p>
                          </td>
                          <td className="px-4 py-2.5 text-xs">
                            <span className="capitalize font-medium text-ink">
                              {r.employeeId?.department}
                            </span>
                            {r.shiftId && (
                              <p className="text-[11px] text-inkMuted">
                                {r.shiftId.name} ({r.shiftId.startTime}–{r.shiftId.endTime})
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-2.5 tabular-nums text-xs text-ink">
                            <div>
                              In:{' '}
                              <strong>
                                {r.punchInAt
                                  ? new Date(r.punchInAt).toLocaleTimeString('en-IN', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : '—'}
                              </strong>
                            </div>
                            <div className="text-inkMuted">
                              Out:{' '}
                              {r.punchOutAt
                                ? new Date(r.punchOutAt).toLocaleTimeString('en-IN', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : 'On duty'}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-xs max-w-[240px] space-y-1.5">
                            {r.punchInLocation?.label || mapHref ? (
                              <div className="space-y-0.5">
                                <p className="flex items-start gap-1 text-ink">
                                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                                  <span className="line-clamp-2">
                                    <strong>In:</strong> {r.punchInLocation?.label || 'GPS Captured'}
                                  </span>
                                </p>
                                {mapHref && (
                                  <a
                                    href={mapHref}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-navy hover:underline"
                                  >
                                    In Map <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </div>
                            ) : (
                              <span className="text-inkMuted">—</span>
                            )}
                            {(r.punchOutLocation?.label || outMapHref) && (
                              <div className="space-y-0.5 border-t border-borderWarm/60 pt-1">
                                <p className="flex items-start gap-1 text-inkMuted">
                                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-700" />
                                  <span className="line-clamp-2">
                                    <strong>Out:</strong> {r.punchOutLocation?.label || 'GPS Captured'}
                                  </span>
                                </p>
                                {outMapHref && (
                                  <a
                                    href={outMapHref}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-navy hover:underline"
                                  >
                                    Out Map <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`inline-block rounded border px-2 py-0.5 text-xs font-medium uppercase ${
                                STATUS_BADGE[r.status] || ''
                              }`}
                            >
                              {r.status.replace('_', ' ')}
                            </span>
                          </td>
                          {isManager && (
                            <td className="px-4 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => openCorrection(r)}
                                className="rounded border border-borderWarm px-2.5 py-1 text-xs font-medium text-navy hover:bg-mutedSurface"
                              >
                                Correct
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Not Punched In Yet */}
          <div className="rounded-lg border border-borderWarm bg-surface shadow-card">
            <div className="border-b border-borderWarm px-4 py-3">
              <h2 className="text-sm font-semibold text-red-800">
                Not Punched In Yet ({todayOverview.notPunchedIn.length})
              </h2>
              <p className="text-xs text-inkMuted">
                Active staff who have not recorded attendance for {date}.
              </p>
            </div>
            {todayOverview.notPunchedIn.length === 0 ? (
              <p className="px-4 py-4 text-xs font-medium text-emerald-700">
                All active staff have punched in or are accounted for today.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-borderWarm bg-mutedSurface text-xs font-semibold uppercase text-inkMuted">
                    <tr>
                      <th className="px-4 py-2.5">Staff</th>
                      <th className="px-4 py-2.5">Department</th>
                      <th className="px-4 py-2.5">Mobile</th>
                      <th className="px-4 py-2.5">Assigned Shift</th>
                      {isManager && <th className="px-4 py-2.5 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-borderWarm">
                    {todayOverview.notPunchedIn.map((emp) => (
                      <tr key={emp._id} className="hover:bg-mutedSurface/40">
                        <td className="px-4 py-2.5">
                          <p className="font-medium text-ink">{emp.name}</p>
                          <p className="font-mono text-[11px] text-inkMuted">
                            {emp.employeeCode}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 capitalize text-xs text-inkMuted">
                          {emp.department}
                        </td>
                        <td className="px-4 py-2.5 tabular-nums text-xs text-inkMuted">
                          {emp.mobile}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-inkMuted">
                          {emp.shiftId
                            ? `${emp.shiftId.name} (${emp.shiftId.startTime}–${emp.shiftId.endTime})`
                            : '—'}
                        </td>
                        {isManager && (
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => openCorrection(undefined, emp._id, 'absent')}
                              className="rounded border border-borderWarm px-2.5 py-1 text-xs font-medium text-navy hover:bg-mutedSurface"
                            >
                              Mark Status
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : tab === 'daily' ? (
        dailyRecords.length === 0 ? (
          <EmptyState
            title={`No attendance punches for ${date}`}
            description="Select another date or add a manual attendance correction."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-borderWarm bg-surface shadow-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-borderWarm bg-mutedSurface text-xs font-semibold uppercase text-inkMuted">
                <tr>
                  <th className="px-4 py-3">Photo</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Dept</th>
                  <th className="px-4 py-3">Punch In</th>
                  <th className="px-4 py-3">Punch Out</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Hours</th>
                  <th className="px-4 py-3">Overtime</th>
                  <th className="px-4 py-3">Status</th>
                  {isManager && <th className="px-4 py-3 text-right">Edit</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-borderWarm">
                {dailyRecords.map((r) => {
                  const photoSrc = resolveMediaUrl(r.punchInPhotoUrl);
                  const outPhotoSrc = resolveMediaUrl(r.punchOutPhotoUrl);
                  const mapHref = formatCoordsLink(r.punchInLocation);
                  const outMapHref = formatCoordsLink(r.punchOutLocation);
                  return (
                  <tr key={r._id} className="hover:bg-mutedSurface/40">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        {photoSrc ? (
                          <button
                            type="button"
                            onClick={() => setPhotoPreviewRecord(r)}
                            className="relative h-10 w-10 overflow-hidden rounded border border-borderWarm"
                          >
                            <img
                              src={photoSrc}
                              alt={r.employeeId?.name || 'In'}
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute bottom-0 inset-x-0 bg-black/60 text-[8px] text-white text-center">IN</span>
                          </button>
                        ) : (
                          <span className="text-xs text-inkMuted">—</span>
                        )}
                        {outPhotoSrc && (
                          <button
                            type="button"
                            onClick={() => setPhotoPreviewRecord(r)}
                            className="relative h-10 w-10 overflow-hidden rounded border border-borderWarm"
                          >
                            <img
                              src={outPhotoSrc}
                              alt={r.employeeId?.name || 'Out'}
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute bottom-0 inset-x-0 bg-red-800/80 text-[8px] text-white text-center">OUT</span>
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-ink">
                        {r.employeeId?.name}
                      </p>
                      <p className="font-mono text-[11px] text-inkMuted">
                        {r.employeeId?.employeeCode}
                      </p>
                    </td>
                    <td className="px-4 py-2.5 capitalize text-xs text-inkMuted">
                      {r.employeeId?.department}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-xs text-ink">
                      {r.punchInAt
                        ? new Date(r.punchInAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-xs text-ink">
                      {r.punchOutAt
                        ? new Date(r.punchOutAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-inkMuted max-w-[200px] space-y-1">
                      {r.punchInLocation?.label ? (
                        <span className="line-clamp-1 text-ink">In: {r.punchInLocation.label}</span>
                      ) : '—'}
                      {mapHref && (
                        <a
                          href={mapHref}
                          target="_blank"
                          rel="noreferrer"
                          className="block text-[11px] text-navy hover:underline"
                        >
                          In Map
                        </a>
                      )}
                      {r.punchOutLocation?.label && (
                        <span className="line-clamp-1 pt-0.5 text-inkMuted">
                          Out: {r.punchOutLocation.label}
                        </span>
                      )}
                      {outMapHref && (
                        <a
                          href={outMapHref}
                          target="_blank"
                          rel="noreferrer"
                          className="block text-[11px] text-navy hover:underline"
                        >
                          Out Map
                        </a>
                      )}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-xs text-ink">
                      {(r.workingMinutes / 60).toFixed(2)}h
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-xs text-ink">
                      {(r.overtimeMinutes / 60).toFixed(2)}h
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 text-xs font-medium uppercase ${
                          STATUS_BADGE[r.status] || ''
                        }`}
                      >
                        {r.status.replace('_', ' ')}
                      </span>
                      {r.isManualCorrection && (
                        <span className="ml-1.5 text-[10px] text-inkMuted">
                          (Edited)
                        </span>
                      )}
                    </td>
                    {isManager && (
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => openCorrection(r)}
                          className="rounded border border-borderWarm px-2.5 py-1 text-xs font-medium text-navy hover:bg-mutedSurface"
                        >
                          Correct
                        </button>
                      </td>
                    )}
                  </tr>
                );})}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="overflow-x-auto rounded-lg border border-borderWarm bg-surface shadow-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-borderWarm bg-mutedSurface text-xs font-semibold uppercase text-inkMuted">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">On Time</th>
                <th className="px-4 py-3">Late</th>
                <th className="px-4 py-3">On Leave</th>
                <th className="px-4 py-3">Absent</th>
                <th className="px-4 py-3">Total Hrs</th>
                <th className="px-4 py-3">Overtime Hrs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {monthlySummary.map((row) => (
                <tr key={row.employee._id} className="hover:bg-mutedSurface/40">
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-ink">
                      {row.employee.name}
                    </p>
                    <p className="font-mono text-[11px] text-inkMuted">
                      {row.employee.employeeCode}
                    </p>
                  </td>
                  <td className="px-4 py-2.5 capitalize text-xs text-inkMuted">
                    {row.employee.department}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-emerald-700 font-medium">
                    {row.stats.onTime}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-amber-700 font-medium">
                    {row.stats.late}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-blue-700">
                    {row.stats.onLeave}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-red-700">
                    {row.stats.absent}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-ink">
                    {row.stats.totalWorkingHours}h
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-ink">
                    {row.stats.totalOvertimeHours}h
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Attendance Correction Modal */}
      <Modal
        open={correctModalOpen}
        onClose={() => setCorrectModalOpen(false)}
        title="Manual Attendance Correction"
        subtitle="Changes are permanently recorded in the Audit Log."
      >
        <form onSubmit={handleCorrectSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                Employee *
              </label>
              <select
                required
                value={corrForm.employeeId}
                onChange={(e) =>
                  setCorrForm({ ...corrForm, employeeId: e.target.value })
                }
                className="mt-1 w-full rounded-md border border-borderWarm bg-surface px-3 py-2 text-sm"
              >
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.employeeCode} — {emp.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                Shift Date *
              </label>
              <input
                type="date"
                required
                value={corrForm.date}
                onChange={(e) => setCorrForm({ ...corrForm, date: e.target.value })}
                className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Status *
            </label>
            <select
              value={corrForm.status}
              onChange={(e) =>
                setCorrForm({
                  ...corrForm,
                  status: e.target.value as AttendanceRecord['status'],
                })
              }
              className="mt-1 w-full rounded-md border border-borderWarm bg-surface px-3 py-2 text-sm"
            >
              <option value="on_time">On Time</option>
              <option value="late">Late</option>
              <option value="absent">Absent</option>
              <option value="on_leave">On Leave</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                Punch In (Optional)
              </label>
              <input
                type="datetime-local"
                value={corrForm.punchInAt}
                onChange={(e) =>
                  setCorrForm({ ...corrForm, punchInAt: e.target.value })
                }
                className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                Punch Out (Optional)
              </label>
              <input
                type="datetime-local"
                value={corrForm.punchOutAt}
                onChange={(e) =>
                  setCorrForm({ ...corrForm, punchOutAt: e.target.value })
                }
                className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Reason for Correction *
            </label>
            <textarea
              required
              minLength={5}
              rows={2}
              value={corrForm.reason}
              onChange={(e) => setCorrForm({ ...corrForm, reason: e.target.value })}
              placeholder="Explain why this attendance record is being adjusted"
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCorrectModalOpen(false)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white"
            >
              {saving ? 'Saving...' : 'Save Correction'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Punch-In & Punch-Out Selfie + GPS Inspection Modal */}
      <Modal
        open={Boolean(photoPreviewRecord)}
        onClose={() => setPhotoPreviewRecord(null)}
        title={`Attendance Verification — ${photoPreviewRecord?.employeeId?.name || ''}`}
        subtitle={`${photoPreviewRecord?.employeeId?.employeeCode || ''} · ${photoPreviewRecord?.employeeId?.department || ''}`}
        maxWidth="max-w-lg"
      >
        {photoPreviewRecord && (
          <div className="space-y-4">
            {/* Punch In Block */}
            <div className="rounded-lg border border-borderWarm p-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase text-emerald-800">Punch In</span>
                <span className="tabular-nums text-inkMuted">
                  {photoPreviewRecord.punchInAt
                    ? new Date(photoPreviewRecord.punchInAt).toLocaleString('en-IN')
                    : '—'}
                </span>
              </div>
              {photoPreviewRecord.punchInPhotoUrl && (
                <img
                  src={resolveMediaUrl(photoPreviewRecord.punchInPhotoUrl)}
                  alt="Punch In Selfie"
                  className="w-full max-h-64 rounded-md border border-borderWarm object-cover bg-mutedSurface"
                />
              )}
              <div className="flex items-start justify-between gap-2 text-xs">
                <span className="text-inkMuted shrink-0">Location</span>
                <span className="text-right text-ink">
                  {photoPreviewRecord.punchInLocation?.label || 'No location label'}
                </span>
              </div>
              {formatCoordsLink(photoPreviewRecord.punchInLocation) && (
                <div className="text-right">
                  <a
                    href={formatCoordsLink(photoPreviewRecord.punchInLocation) || '#'}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline"
                  >
                    Open Punch-In Map <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>

            {/* Punch Out Block */}
            {(photoPreviewRecord.punchOutAt || photoPreviewRecord.punchOutPhotoUrl) && (
              <div className="rounded-lg border border-borderWarm p-3 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase text-red-800">Punch Out</span>
                  <span className="tabular-nums text-inkMuted">
                    {photoPreviewRecord.punchOutAt
                      ? new Date(photoPreviewRecord.punchOutAt).toLocaleString('en-IN')
                      : '—'}
                  </span>
                </div>
                {photoPreviewRecord.punchOutPhotoUrl && (
                  <img
                    src={resolveMediaUrl(photoPreviewRecord.punchOutPhotoUrl)}
                    alt="Punch Out Selfie"
                    className="w-full max-h-64 rounded-md border border-borderWarm object-cover bg-mutedSurface"
                  />
                )}
                <div className="flex items-start justify-between gap-2 text-xs">
                  <span className="text-inkMuted shrink-0">Location</span>
                  <span className="text-right text-ink">
                    {photoPreviewRecord.punchOutLocation?.label || 'No location label'}
                  </span>
                </div>
                {formatCoordsLink(photoPreviewRecord.punchOutLocation) && (
                  <div className="text-right">
                    <a
                      href={formatCoordsLink(photoPreviewRecord.punchOutLocation) || '#'}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline"
                    >
                      Open Punch-Out Map <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
