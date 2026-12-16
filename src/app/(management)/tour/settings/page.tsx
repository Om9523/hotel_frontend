'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { TourSetting } from '@/lib/tourTypes';
import { User } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { Save, UserPlus } from 'lucide-react';

export default function TourSettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [config, setConfig] = useState<TourSetting | null>(null);
  const [tourUsers, setTourUsers] = useState<User[]>([]);
  const [saving, setSaving] = useState(false);
  const [staffModal, setStaffModal] = useState(false);
  const [staffForm, setStaffForm] = useState({
    name: '',
    mobile: '',
    email: '',
    role: 'sales_agent' as 'sales_agent' | 'operations' | 'accounts',
    temporaryPassword: '',
  });

  const isManager = user?.role === 'manager';

  const loadAll = useCallback(async () => {
    try {
      const [cfg, allUsers] = await Promise.all([
        apiFetch<TourSetting>('/tour/settings'),
        apiFetch<User[]>('/users'),
      ]);
      setConfig(cfg);
      setTourUsers(
        allUsers.filter((u) => ['sales_agent', 'operations', 'accounts'].includes(u.role))
      );
    } catch {
      showToast({ type: 'error', title: 'Failed to load Tour settings' });
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    try {
      const updated = await apiFetch<TourSetting>('/tour/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          agencyName: config.agencyName,
          phone: config.phone,
          email: config.email,
          address: config.address,
          state: config.state,
          gstin: config.gstin,
          sacCode: config.sacCode,
          defaultGstPercent: Number(config.defaultGstPercent),
          defaultMarkupPercent: Number(config.defaultMarkupPercent),
          defaultTerms: config.defaultTerms,
          defaultCancellationPolicy: config.defaultCancellationPolicy,
          whatsappAutoReplyEnabled: config.whatsappAutoReplyEnabled,
          whatsappAutoReplyText: config.whatsappAutoReplyText,
        }),
      });
      setConfig(updated);
      showToast({ type: 'success', title: 'Tour settings updated' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/users/tour-staff', {
        method: 'POST',
        body: JSON.stringify(staffForm),
      });
      showToast({ type: 'success', title: 'Tour staff account created (no attendance required)' });
      setStaffModal(false);
      setStaffForm({ name: '', mobile: '', email: '', role: 'sales_agent', temporaryPassword: '' });
      loadAll();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to create staff',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  if (!config) return null;

  return (
    <div className="space-y-6">
      <form onSubmit={handleSaveSettings} className="rounded-xl border border-borderWarm bg-surface p-5 shadow-card space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-heading text-base font-bold text-ink">
              Agency Profile, Configurable GST &amp; Pricing Defaults
            </h2>
            <p className="text-xs text-inkMuted">
              Isolated configuration for Sharma Tours &amp; Travels (separate from Hotel settings)
            </p>
          </div>
          {isManager && (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy px-4 text-xs font-semibold text-white hover:bg-navy-hover"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="font-semibold uppercase text-inkMuted">Agency Name</label>
            <input disabled={!isManager} value={config.agencyName} onChange={(e) => setConfig({ ...config, agencyName: e.target.value })} className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          </div>
          <div>
            <label className="font-semibold uppercase text-inkMuted">Default GST % (Configurable)</label>
            <input disabled={!isManager} type="number" min={0} max={28} step={0.5} value={config.defaultGstPercent} onChange={(e) => setConfig({ ...config, defaultGstPercent: Number(e.target.value) })} className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          </div>
          <div>
            <label className="font-semibold uppercase text-inkMuted">Default Markup %</label>
            <input disabled={!isManager} type="number" min={0} max={100} value={config.defaultMarkupPercent} onChange={(e) => setConfig({ ...config, defaultMarkupPercent: Number(e.target.value) })} className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          </div>
          <div>
            <label className="font-semibold uppercase text-inkMuted">GSTIN</label>
            <input disabled={!isManager} value={config.gstin} onChange={(e) => setConfig({ ...config, gstin: e.target.value })} className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          </div>
          <div>
            <label className="font-semibold uppercase text-inkMuted">State (CGST/SGST vs IGST)</label>
            <input disabled={!isManager} value={config.state} onChange={(e) => setConfig({ ...config, state: e.target.value })} className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          </div>
          <div>
            <label className="font-semibold uppercase text-inkMuted">SAC Code</label>
            <input disabled={!isManager} value={config.sacCode} onChange={(e) => setConfig({ ...config, sacCode: e.target.value })} className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="font-semibold uppercase text-inkMuted">Default Terms &amp; Conditions</label>
            <textarea disabled={!isManager} rows={2} value={config.defaultTerms} onChange={(e) => setConfig({ ...config, defaultTerms: e.target.value })} className="mt-1 w-full rounded border border-borderWarm p-2.5 text-xs" />
          </div>
          <div>
            <label className="font-semibold uppercase text-inkMuted">Default Cancellation Policy</label>
            <textarea disabled={!isManager} rows={2} value={config.defaultCancellationPolicy} onChange={(e) => setConfig({ ...config, defaultCancellationPolicy: e.target.value })} className="mt-1 w-full rounded border border-borderWarm p-2.5 text-xs" />
          </div>
        </div>
      </form>

      {/* Tour Staff Directory (No Hotel Attendance) */}
      <div className="rounded-xl border border-borderWarm bg-surface p-5 shadow-card space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-heading text-base font-bold text-ink">
              Tour &amp; Travels Staff Accounts ({tourUsers.length})
            </h3>
            <p className="text-xs text-inkMuted">
              Dedicated Sales, Operations, and Accounts staff (Attendance punch-in disabled for Tour module)
            </p>
          </div>
          {isManager && (
            <button
              type="button"
              onClick={() => setStaffModal(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy px-3.5 text-xs font-semibold text-white"
            >
              <UserPlus className="h-3.5 w-3.5" /> Add Tour Staff
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-borderWarm bg-canvas text-[11px] font-semibold uppercase text-inkMuted">
              <tr><th className="px-3 py-2.5">Code</th><th className="px-3 py-2.5">Name</th><th className="px-3 py-2.5">Role</th><th className="px-3 py-2.5">Mobile</th></tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {tourUsers.map((u) => (
                <tr key={u._id || u.id}>
                  <td className="px-3 py-2.5 font-mono font-bold text-navy">{u.employeeCode}</td>
                  <td className="px-3 py-2.5 font-semibold">{u.name}</td>
                  <td className="px-3 py-2.5 uppercase text-xs">{u.role.replace('_', ' ')}</td>
                  <td className="px-3 py-2.5">{u.mobile}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={staffModal} onClose={() => setStaffModal(false)} title="Create Tour & Travels Staff ID">
        <form onSubmit={handleCreateStaff} className="space-y-3 text-xs">
          <input required placeholder="Full Name" value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <input required placeholder="10-digit Mobile" value={staffForm.mobile} onChange={(e) => setStaffForm({ ...staffForm, mobile: e.target.value })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
            <select value={staffForm.role} onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value as typeof staffForm.role })} className="h-9 rounded border border-borderWarm px-2 text-sm">
              <option value="sales_agent">Sales Agent</option>
              <option value="operations">Operations</option>
              <option value="accounts">Accounts</option>
            </select>
          </div>
          <input placeholder="Email (optional)" value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          <input required type="password" placeholder="Temporary Password (min 6 chars)" value={staffForm.temporaryPassword} onChange={(e) => setStaffForm({ ...staffForm, temporaryPassword: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setStaffModal(false)} className="h-9 rounded-lg border border-borderWarm px-4 text-sm">Cancel</button>
            <button type="submit" className="h-9 rounded-lg bg-navy px-4 text-sm font-semibold text-white">Create User</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
