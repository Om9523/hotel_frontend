'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { AttendanceRecord, Employee } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton, EmptyState } from '@/components/ui/Feedback';
import { Edit2 } from 'lucide-react';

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

const STATUS_BADGE: Record<string, string> = {
  on_time: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  late: 'bg-amber-50 text-amber-800 border-amber-200',
  absent: 'bg-red-50 text-red-800 border-red-200',
  on_leave: 'bg-blue-50 text-blue-800 border-blue-200',
};

export default function AttendancePage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'daily' | 'monthly'>('daily');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const [dailyRecords, setDailyRecords] = useState<AttendanceRecord[]>([]);
  const [monthlySummary, setMonthlySummary] = useState<MonthlyRow[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);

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
      const [empList, daily, monthly] = await Promise.all([
        apiFetch<Employee[]>('/employees'),
        apiFetch<AttendanceRecord[]>(`/attendance?date=${date}`),
        apiFetch<{ month: string; summary: MonthlyRow[] }>(
          `/attendance/monthly?month=${month}`
        ),
      ]);
      setEmployees(empList);
      setDailyRecords(daily);
      setMonthlySummary(monthly.summary);
    } finally {
      setLoading(false);
    }
  }, [date, month]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCorrection = (rec?: AttendanceRecord) => {
    setCorrForm({
      employeeId: rec?.employeeId?._id || employees[0]?._id || '',
      date: rec?.date || date,
      status: rec?.status || 'on_time',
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
        <div className="flex items-center gap-2">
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

          {tab === 'daily' ? (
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
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Dept</th>
                  <th className="px-4 py-3">Punch In</th>
                  <th className="px-4 py-3">Punch Out</th>
                  <th className="px-4 py-3">Hours</th>
                  <th className="px-4 py-3">Overtime</th>
                  <th className="px-4 py-3">Status</th>
                  {isManager && <th className="px-4 py-3 text-right">Edit</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-borderWarm">
                {dailyRecords.map((r) => (
                  <tr key={r._id} className="hover:bg-mutedSurface/40">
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
                ))}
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
    </div>
  );
}
