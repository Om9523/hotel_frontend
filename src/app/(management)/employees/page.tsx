'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { Employee, Shift } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton, EmptyState } from '@/components/ui/Feedback';
import { Plus, Search, Edit2, KeyRound, IndianRupee } from 'lucide-react';

export default function EmployeesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    mobile: '',
    email: '',
    role: 'housekeeping' as Employee['department'],
    shiftId: '',
    dailyRate: 650,
    leaveBalance: 12,
    temporaryPassword: '',
    isActive: true,
  });

  const [resetTarget, setResetTarget] = useState<Employee | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const [rateTarget, setRateTarget] = useState<Employee | null>(null);
  const [rateValue, setRateValue] = useState(650);
  const [savingRate, setSavingRate] = useState(false);

  const isManager = user?.role === 'manager';
  const isSuperAdmin = user?.role === 'super_admin';

  const loadData = useCallback(async () => {
    try {
      const [empData, shiftData] = await Promise.all([
        apiFetch<Employee[]>('/employees'),
        apiFetch<Shift[]>('/shifts'),
      ]);
      setEmployees(empData);
      setShifts(shiftData);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      mobile: '',
      email: '',
      role: 'housekeeping',
      shiftId: shifts[0]?._id || '',
      dailyRate: 650,
      leaveBalance: 12,
      temporaryPassword: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (emp: Employee) => {
    setEditing(emp);
    setForm({
      name: emp.name,
      mobile: emp.mobile,
      email: '',
      role: emp.department,
      shiftId: emp.shiftId?._id || '',
      dailyRate: emp.dailyRate,
      leaveBalance: emp.leaveBalance,
      temporaryPassword: '',
      isActive: emp.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/employees/${editing._id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: form.name,
            mobile: form.mobile,
            role: form.role,
            shiftId: form.shiftId,
            dailyRate: form.dailyRate,
            leaveBalance: form.leaveBalance,
            isActive: form.isActive,
          }),
        });
        showToast({ type: 'success', title: `${form.name} updated` });
      } else {
        await apiFetch('/employees', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        showToast({
          type: 'success',
          title: `Employee ${form.name} created`,
          description: 'Must change temporary password on first login.',
        });
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetting(true);
    try {
      const uid =
        typeof resetTarget.userId === 'string'
          ? resetTarget.userId
          : resetTarget.userId?._id || resetTarget.userId?.id;
      await apiFetch(`/users/${uid}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ temporaryPassword: resetPassword }),
      });
      showToast({
        type: 'success',
        title: `Password reset for ${resetTarget.name}`,
      });
      setResetTarget(null);
      setResetPassword('');
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Reset failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setResetting(false);
    }
  };

  const filtered = employees.filter((e) => {
    if (deptFilter && e.department !== deptFilter) return false;
    if (
      search &&
      !e.name.toLowerCase().includes(search.toLowerCase()) &&
      !e.employeeCode.toLowerCase().includes(search.toLowerCase()) &&
      !e.mobile.includes(search)
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-borderWarm bg-surface p-3.5 shadow-card">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-inkMuted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, mobile..."
              className="w-56 rounded-md border border-borderWarm py-1.5 pl-8 pr-3 text-sm focus:border-navy focus:outline-none"
            />
            {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-md border border-borderWarm bg-surface px-3 py-1.5 text-sm"
          >
            <option value="">All Departments</option>
            <option value="manager">Manager</option>
            <option value="reception">Reception</option>
            <option value="housekeeping">Housekeeping</option>
            <option value="kitchen">Kitchen</option>
          </select>
          {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>

        {isManager && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-md bg-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-hover"
          >
            <Plus className="h-4 w-4" />
            Add Employee
          </button>
        )}
        {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>

      {loading ? (
        <div className="rounded-lg border border-borderWarm bg-surface">
          <TableSkeleton rows={6} />
          {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
      ) : filtered.length === 0 ? (
        <EmptyState title="No employees found" />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-borderWarm bg-surface shadow-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-borderWarm bg-mutedSurface text-xs font-semibold uppercase text-inkMuted">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Assigned Shift</th>
                <th className="px-4 py-3">Daily Rate</th>
                <th className="px-4 py-3">Leave Bal.</th>
                <th className="px-4 py-3">Status</th>
                {(isManager || isSuperAdmin) && (
                  <th className="px-4 py-3 text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {filtered.map((emp) => (
                <tr key={emp._id} className="hover:bg-mutedSurface/40">
                  <td className="px-4 py-2.5 font-mono text-xs font-semibold text-navy">
                    {emp.employeeCode}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-ink">
                    {emp.name}
                  </td>
                  <td className="px-4 py-2.5 capitalize text-ink">
                    {emp.department}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-inkMuted">
                    {emp.mobile}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-inkMuted">
                    {emp.shiftId
                      ? `${emp.shiftId.name} (${emp.shiftId.startTime}–${emp.shiftId.endTime})`
                      : '—'}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-ink">
                    ₹{emp.dailyRate.toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-ink">
                    {emp.leaveBalance} d
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
                        emp.isActive
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-slate-100 text-inkMuted'
                      }`}
                    >
                      {emp.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  {(isManager || isSuperAdmin) && (
                    <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1.5">
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setRateTarget(emp);
                            setRateValue(emp.dailyRate);
                          }}
                          className="inline-flex items-center gap-1 rounded border border-borderWarm px-2.5 py-1 text-xs font-medium text-navy hover:bg-mutedSurface"
                        >
                          <IndianRupee className="h-3 w-3" />
                          Edit Salary
                        </button>
                      )}
                      {isManager && emp.department !== 'manager' && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(emp)}
                            className="inline-flex items-center gap-1 rounded border border-borderWarm px-2.5 py-1 text-xs font-medium text-ink hover:bg-mutedSurface"
                          >
                            <Edit2 className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(emp);
                              setResetPassword('');
                            }}
                            className="inline-flex items-center gap-1 rounded border border-borderWarm px-2.5 py-1 text-xs font-medium text-navy hover:bg-mutedSurface"
                          >
                            <KeyRound className="h-3 w-3" />
                            Reset PW
                          </button>
                        </>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
      )}

      {/* Create / Edit Employee Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Create Employee Profile'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
              />
              {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                Mobile (10 digits) *
              </label>
              <input
                type="tel"
                required
                pattern="\d{10}"
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
              />
              {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
            {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                Department / Role *
              </label>
              <select
                value={form.role}
                onChange={(e) =>
                  setForm({
                    ...form,
                    role: e.target.value as Employee['department'],
                  })
                }
                className="mt-1 w-full rounded-md border border-borderWarm bg-surface px-3 py-2 text-sm"
              >
                <option value="reception">Reception</option>
                <option value="housekeeping">Housekeeping</option>
                <option value="kitchen">Kitchen</option>
              </select>
              {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                Assigned Shift *
              </label>
              <select
                required
                value={form.shiftId}
                onChange={(e) => setForm({ ...form, shiftId: e.target.value })}
                className="mt-1 w-full rounded-md border border-borderWarm bg-surface px-3 py-2 text-sm"
              >
                {shifts.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.startTime}–{s.endTime})
                  </option>
                ))}
              </select>
              {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
            {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                Daily Rate (₹) *
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.dailyRate}
                onChange={(e) =>
                  setForm({ ...form, dailyRate: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
              />
              {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                Leave Balance (Days)
              </label>
              <input
                type="number"
                min={0}
                value={form.leaveBalance}
                onChange={(e) =>
                  setForm({ ...form, leaveBalance: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
              />
              {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
            {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>

          {!editing && (
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                Temporary Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={form.temporaryPassword}
                onChange={(e) =>
                  setForm({ ...form, temporaryPassword: e.target.value })
                }
                className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
              />
              {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
          )}

          {editing && (
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="rounded border-borderWarm"
              />
              Account Active
            </label>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy-hover disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Employee'}
            </button>
            {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset Password — ${resetTarget?.name || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <p className="text-xs text-inkMuted">
            The employee will be forced to choose a new password on their next login.
          </p>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              New Temporary Password *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
            />
            {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResetTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={resetting}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white"
            >
              {resetting ? 'Resetting...' : 'Reset Password'}
            </button>
            {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
        </form>
      </Modal>
      {/* Super Admin Daily Salary Rate Modal */}
      <Modal
        open={Boolean(rateTarget)}
        onClose={() => setRateTarget(null)}
        title={`Edit Salary Rate — ${rateTarget?.name || ''}`}
        subtitle={`${rateTarget?.employeeCode || ''} · ${rateTarget?.department || ''}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rateTarget) return;
            setSavingRate(true);
            try {
              await apiFetch(`/employees/${rateTarget._id}/salary-rate`, {
                method: 'PATCH',
                body: JSON.stringify({ dailyRate: Number(rateValue) }),
              });
              showToast({
                type: 'success',
                title: `Daily rate updated for ${rateTarget.name}`,
              });
              setRateTarget(null);
              loadData();
            } catch (err) {
              showToast({
                type: 'error',
                title: 'Update failed',
                description:
                  err instanceof ApiClientError ? err.message : 'Server error',
              });
            } finally {
              setSavingRate(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Rate (₹ / day) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={rateValue}
              onChange={(e) => setRateValue(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateTarget(null)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRate}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingRate ? 'Saving...' : 'Save Rate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
