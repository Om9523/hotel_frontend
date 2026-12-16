'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { User } from '@/lib/types';
import { useToast } from '@/context/ToastContext';
import { TableSkeleton } from '@/components/ui/Feedback';
import { ShieldPlus, Search } from 'lucide-react';

export default function UsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [form, setForm] = useState({
    name: '',
    mobile: '',
    email: '',
    temporaryPassword: '',
    dailyRate: 1800,
  });
  const [creating, setCreating] = useState(false);

  const loadUsers = useCallback(async () => {
    try {
      const data = await apiFetch<User[]>('/users');
      setUsers(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateManager = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const created = await apiFetch<User>('/users/managers', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      showToast({
        type: 'success',
        title: `Manager account ${created.employeeCode} created`,
        description: 'They will be required to change their password on first login.',
      });
      setForm({
        name: '',
        mobile: '',
        email: '',
        temporaryPassword: '',
        dailyRate: 1800,
      });
      loadUsers();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Creation failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setCreating(false);
    }
  };

  const filtered = users.filter((u) => {
    if (roleFilter && u.role !== roleFilter) return false;
    if (
      search &&
      !u.name.toLowerCase().includes(search.toLowerCase()) &&
      !u.employeeCode.toLowerCase().includes(search.toLowerCase()) &&
      !u.mobile.includes(search)
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Create Manager ID Form (Super Admin Only Action) */}
      <div className="rounded-lg border border-borderWarm bg-surface p-5 shadow-card h-fit">
        <div className="flex items-center gap-2 border-b border-borderWarm pb-3">
          <ShieldPlus className="h-4 w-4 text-navy" />
          <h2 className="text-sm font-semibold text-ink">
            Create Manager Account
          </h2>
        </div>
        <p className="mt-2 text-xs text-inkMuted">
          Super Admin can issue Admin (Manager) login IDs. All other modules are strictly read-only.
        </p>

        <form onSubmit={handleCreateManager} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Arvind Deshpande"
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm focus:border-navy focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Mobile Number *
            </label>
            <input
              type="tel"
              required
              pattern="\d{10}"
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
              placeholder="10-digit mobile"
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm focus:border-navy focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Email (Optional)
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="manager@rajresidency.in"
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm focus:border-navy focus:outline-none"
            />
          </div>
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
              placeholder="Min 6 characters"
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm focus:border-navy focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Daily Salary Rate (₹ / day)
            </label>
            <input
              type="number"
              min={0}
              value={form.dailyRate}
              onChange={(e) =>
                setForm({ ...form, dailyRate: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm tabular-nums focus:border-navy focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="w-full rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-hover disabled:opacity-60"
          >
            {creating ? 'Creating Manager ID...' : 'Create Manager ID'}
          </button>
        </form>
      </div>

      {/* All System Users Directory */}
      <div className="lg:col-span-2 rounded-lg border border-borderWarm bg-surface shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borderWarm px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">
            All System User IDs ({filtered.length})
          </h2>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-inkMuted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, name..."
                className="w-44 rounded-md border border-borderWarm py-1 pl-8 pr-2.5 text-xs focus:border-navy focus:outline-none"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-md border border-borderWarm bg-surface px-2.5 py-1 text-xs"
            >
              <option value="">All Roles</option>
              <option value="super_admin">Super Admin</option>
              <option value="manager">Manager</option>
              <option value="reception">Reception</option>
              <option value="housekeeping">Housekeeping</option>
              <option value="kitchen">Kitchen</option>
            </select>
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={6} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-borderWarm bg-mutedSurface text-xs font-semibold uppercase text-inkMuted">
                <tr>
                  <th className="px-4 py-2.5">ID</th>
                  <th className="px-4 py-2.5">Name</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Mobile</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderWarm">
                {filtered.map((u) => (
                  <tr key={u._id} className="hover:bg-mutedSurface/40">
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-navy">
                      {u.employeeCode}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-ink">
                      {u.name}
                    </td>
                    <td className="px-4 py-2.5 text-xs uppercase text-inkMuted">
                      {u.role.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-xs text-inkMuted">
                      {u.mobile}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
                          u.isActive
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-slate-100 text-inkMuted'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
