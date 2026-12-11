'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { Shift } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton } from '@/components/ui/Feedback';
import { Plus, Edit2, Moon } from 'lucide-react';

export default function ShiftsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Shift | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    code: '',
    startTime: '07:00',
    endTime: '15:00',
    graceMinutes: 15,
  });

  const isManager = user?.role === 'manager';

  const loadShifts = useCallback(async () => {
    try {
      const data = await apiFetch<Shift[]>('/shifts');
      setShifts(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShifts();
  }, [loadShifts]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', code: '', startTime: '07:00', endTime: '15:00', graceMinutes: 15 });
    setModalOpen(true);
  };

  const openEdit = (s: Shift) => {
    setEditing(s);
    setForm({
      name: s.name,
      code: s.code,
      startTime: s.startTime,
      endTime: s.endTime,
      graceMinutes: s.graceMinutes,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/shifts/${editing._id}`, {
          method: 'PATCH',
          body: JSON.stringify(form),
        });
        showToast({ type: 'success', title: 'Shift updated' });
      } else {
        await apiFetch('/shifts', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        showToast({ type: 'success', title: 'Shift created' });
      }
      setModalOpen(false);
      loadShifts();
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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-lg border border-borderWarm bg-surface px-4 py-3 shadow-card">
        <div>
          <h2 className="text-sm font-semibold text-ink">Shift Definitions</h2>
          <p className="text-xs text-inkMuted">
            Configure shift start/end times and late grace periods. Night shifts crossing midnight are handled automatically.
          </p>
        </div>
        {isManager && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-md bg-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-hover"
          >
            <Plus className="h-4 w-4" />
            Add Shift
          </button>
        )}
      </div>

      {loading ? (
        <div className="rounded-lg border border-borderWarm bg-surface">
          <TableSkeleton rows={3} />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-borderWarm bg-surface shadow-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-borderWarm bg-mutedSurface text-xs font-semibold uppercase text-inkMuted">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Shift Name</th>
                <th className="px-4 py-3">Timing</th>
                <th className="px-4 py-3">Grace Period</th>
                <th className="px-4 py-3">Midnight Rollover</th>
                {isManager && <th className="px-4 py-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {shifts.map((s) => (
                <tr key={s._id} className="hover:bg-mutedSurface/40">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-navy">
                    {s.code}
                  </td>
                  <td className="px-4 py-3 font-medium text-ink">{s.name}</td>
                  <td className="px-4 py-3 tabular-nums text-ink">
                    {s.startTime} – {s.endTime}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-inkMuted">
                    {s.graceMinutes} min
                  </td>
                  <td className="px-4 py-3">
                    {s.crossesMidnight ? (
                      <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-ink">
                        <Moon className="h-3 w-3" /> Crosses Midnight
                      </span>
                    ) : (
                      <span className="text-xs text-inkMuted">Same Day</span>
                    )}
                  </td>
                  {isManager && (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        className="inline-flex items-center gap-1 rounded border border-borderWarm px-2.5 py-1 text-xs font-medium text-ink hover:bg-mutedSurface"
                      >
                        <Edit2 className="h-3 w-3" />
                        Edit
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Create Shift'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                Shift Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Morning Shift"
                className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                Code
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="MORN"
                className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                Start Time *
              </label>
              <input
                type="time"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                End Time *
              </label>
              <input
                type="time"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">
                Grace (min)
              </label>
              <input
                type="number"
                min={0}
                max={180}
                value={form.graceMinutes}
                onChange={(e) =>
                  setForm({ ...form, graceMinutes: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-borderWarm px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white"
            >
              {saving ? 'Saving...' : 'Save Shift'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
