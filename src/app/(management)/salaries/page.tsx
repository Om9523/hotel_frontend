'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiFetch, ApiClientError, API_BASE } from '@/lib/api';
import { SalaryRecord } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { TableSkeleton, EmptyState } from '@/components/ui/Feedback';
import { Lock, RefreshCw, FileText, Printer, Download } from 'lucide-react';

export default function SalariesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [salaries, setSalaries] = useState<SalaryRecord[]>([]);
  const [isFinalized, setIsFinalized] = useState(false);
  const [loading, setLoading] = useState(true);

  const [slipTarget, setSlipTarget] = useState<SalaryRecord | null>(null);
  const [finalizeConfirmOpen, setFinalizeConfirmOpen] = useState(false);
  const [processing, setProcessing] = useState(false);

  const isManager = user?.role === 'manager';

  const loadSalaries = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{
        month: string;
        isFinalized: boolean;
        salaries: SalaryRecord[];
      }>(`/salaries?month=${month}`);
      setSalaries(data.salaries);
      setIsFinalized(data.isFinalized);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadSalaries();
  }, [loadSalaries]);

  const handleRecalculate = async () => {
    setProcessing(true);
    try {
      const data = await apiFetch<{
        month: string;
        isFinalized: boolean;
        salaries: SalaryRecord[];
      }>('/salaries/recalculate', {
        method: 'POST',
        body: JSON.stringify({ month }),
      });
      setSalaries(data.salaries);
      showToast({ type: 'success', title: `Payroll recalculated for ${month}` });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Recalculation blocked',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleFinalize = async () => {
    setProcessing(true);
    try {
      const data = await apiFetch<{
        month: string;
        isFinalized: boolean;
        salaries: SalaryRecord[];
      }>('/salaries/finalize', {
        method: 'POST',
        body: JSON.stringify({ month }),
      });
      setSalaries(data.salaries);
      setIsFinalized(true);
      setFinalizeConfirmOpen(false);
      showToast({
        type: 'success',
        title: `Payroll finalized & locked for ${month}`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Finalization failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setProcessing(false);
    }
  };

  const totalPayout = salaries.reduce((sum, s) => sum + s.netSalary, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-borderWarm bg-surface p-3.5 shadow-card">
        <div className="flex items-center gap-3">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-md border border-borderWarm px-3 py-1.5 text-sm"
          />
          {isFinalized ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
              <Lock className="h-3.5 w-3.5" />
              Finalized & Locked
            </span>
          ) : (
            <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
              Draft Calculation
            </span>
          )}
          <span className="text-xs text-inkMuted tabular-nums">
            Total Payout:{' '}
            <strong className="text-navy">
              ₹{totalPayout.toLocaleString('en-IN')}
            </strong>
          </span>
        </div>

        {isManager && !isFinalized && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRecalculate}
              disabled={processing}
              className="inline-flex items-center gap-1.5 rounded-md border border-borderWarm bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-mutedSurface"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Recalculate
            </button>
            <button
              type="button"
              onClick={() => setFinalizeConfirmOpen(true)}
              disabled={processing || salaries.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md bg-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-hover disabled:opacity-60"
            >
              <Lock className="h-3.5 w-3.5" />
              Finalize Month
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="rounded-lg border border-borderWarm bg-surface">
          <TableSkeleton rows={6} />
        </div>
      ) : salaries.length === 0 ? (
        <EmptyState title="No salary data for selected month" />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-borderWarm bg-surface shadow-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-borderWarm bg-mutedSurface text-xs font-semibold uppercase text-inkMuted">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Daily Rate</th>
                <th className="px-4 py-3">Present</th>
                <th className="px-4 py-3">OT (Hrs)</th>
                <th className="px-4 py-3">Base + OT</th>
                <th className="px-4 py-3">Late Ded.</th>
                <th className="px-4 py-3">Unpaid Ded.</th>
                <th className="px-4 py-3">Net Salary</th>
                <th className="px-4 py-3 text-right">Slip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {salaries.map((s) => (
                <tr key={s._id} className="hover:bg-mutedSurface/40">
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-ink">
                      {s.employeeId?.name}
                    </p>
                    <p className="text-[11px] text-inkMuted capitalize">
                      {s.employeeId?.employeeCode} · {s.employeeId?.department}
                    </p>
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-ink">
                    ₹{s.dailyRate.toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-ink">
                    {s.presentDays}d{' '}
                    <span className="text-[11px] text-inkMuted">
                      ({s.lateDays}L)
                    </span>
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-ink">
                    {s.overtimeHours}h
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-ink">
                    ₹{(s.basePay + s.overtimePay).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-red-700">
                    -₹{s.lateDeduction.toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-red-700">
                    -₹{s.unpaidLeaveDeduction.toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums font-bold text-navy">
                    ₹{s.netSalary.toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSlipTarget(s)}
                      className="inline-flex items-center gap-1 rounded border border-borderWarm px-2.5 py-1 text-xs font-medium text-navy hover:bg-mutedSurface"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      View Slip
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Printable / PDF Salary Slip Modal */}
      <Modal
        open={Boolean(slipTarget)}
        onClose={() => setSlipTarget(null)}
        title={`Salary Slip — ${slipTarget?.employeeId?.name || ''}`}
        subtitle={`Payroll Month: ${month}`}
        maxWidth="max-w-xl"
      >
        {slipTarget && (
          <div className="space-y-4">
            <div className="rounded-md border border-borderWarm p-5 space-y-4 bg-surface">
              <div className="flex items-center justify-between border-b border-borderWarm pb-3">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-navy">
                    Hotel Raj Residency
                  </h3>
                  <p className="text-xs text-inkMuted">
                    Salary Slip for {slipTarget.month}
                  </p>
                </div>
                <span
                  className={`rounded px-2.5 py-1 text-xs font-semibold uppercase ${
                    slipTarget.status === 'finalized'
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {slipTarget.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-ink">
                <div>
                  <span className="text-inkMuted">Employee:</span>{' '}
                  <strong>{slipTarget.employeeId?.name}</strong>
                </div>
                <div>
                  <span className="text-inkMuted">ID:</span>{' '}
                  <strong>{slipTarget.employeeId?.employeeCode}</strong>
                </div>
                <div>
                  <span className="text-inkMuted">Department:</span>{' '}
                  <span className="capitalize">
                    {slipTarget.employeeId?.department}
                  </span>
                </div>
                <div>
                  <span className="text-inkMuted">Daily Rate:</span> ₹
                  {slipTarget.dailyRate.toLocaleString('en-IN')}
                </div>
              </div>

              <div className="rounded bg-mutedSurface/60 p-3 grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div>On Time: {slipTarget.onTimeDays}d</div>
                <div>Late: {slipTarget.lateDays}d</div>
                <div>Paid Leave: {slipTarget.paidLeaveDays}d</div>
                <div>Unpaid Leave: {slipTarget.unpaidLeaveDays}d</div>
                <div>Absent: {slipTarget.absentDays}d</div>
                <div>Overtime: {slipTarget.overtimeHours} hrs</div>
              </div>

              <div className="space-y-1.5 border-t border-borderWarm pt-3 text-sm tabular-nums">
                <div className="flex justify-between">
                  <span className="text-inkMuted">
                    Base Pay ({slipTarget.presentDays} × ₹{slipTarget.dailyRate})
                  </span>
                  <span>₹{slipTarget.basePay.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Overtime Pay</span>
                  <span>+₹{slipTarget.overtimePay.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-red-700">
                  <span>Late Deduction</span>
                  <span>-₹{slipTarget.lateDeduction.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-red-700">
                  <span>Unpaid Leave Deduction</span>
                  <span>
                    -₹{slipTarget.unpaidLeaveDeduction.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between border-t border-navy/20 pt-2 text-base font-bold text-navy">
                  <span>Net Payable Salary</span>
                  <span>₹{slipTarget.netSalary.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md border border-borderWarm px-3.5 py-2 text-xs font-medium text-ink hover:bg-mutedSurface"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
              <a
                href={`${API_BASE}/salaries/${slipTarget._id}/slip`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-hover"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </a>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={finalizeConfirmOpen}
        onClose={() => setFinalizeConfirmOpen(false)}
        onConfirm={handleFinalize}
        loading={processing}
        title={`Finalize Payroll for ${month}?`}
        message="Once finalized, salary calculations for this month are permanently locked and cannot be recalculated."
        confirmLabel="Finalize & Lock Month"
      />
    </div>
  );
}
