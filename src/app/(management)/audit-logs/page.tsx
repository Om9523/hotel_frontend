'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiFetch } from '@/lib/api';
import { AuditLogEntry } from '@/lib/types';
import { TableSkeleton, EmptyState } from '@/components/ui/Feedback';
import { Search } from 'lucide-react';

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const q = search ? `?search=${encodeURIComponent(search)}` : '';
      const data = await apiFetch<AuditLogEntry[]>(`/dashboard/audit-logs${q}`);
      setLogs(data);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadLogs, 250);
    return () => clearTimeout(t);
  }, [loadLogs]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-borderWarm bg-surface p-3.5 shadow-card">
        <div>
          <h2 className="text-sm font-semibold text-ink">System Audit Trail</h2>
          <p className="text-xs text-inkMuted">
            Immutable record of approvals, rejections, attendance edits, salary locks, and account changes.
          </p>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-inkMuted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter logs..."
            className="w-64 rounded-md border border-borderWarm py-1.5 pl-8 pr-3 text-sm focus:border-navy focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="rounded-lg border border-borderWarm bg-surface">
          <TableSkeleton rows={8} />
        </div>
      ) : logs.length === 0 ? (
        <EmptyState title="No audit log entries match" />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-borderWarm bg-surface shadow-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-borderWarm bg-mutedSurface text-xs font-semibold uppercase text-inkMuted">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {logs.map((log) => (
                <tr key={log._id} className="hover:bg-mutedSurface/40">
                  <td className="px-4 py-2.5 whitespace-nowrap text-xs text-inkMuted tabular-nums">
                    {new Date(log.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <span className="font-medium text-ink">
                      {log.actorName}
                    </span>
                    <span className="ml-1.5 text-[11px] uppercase text-inkMuted">
                      ({log.actorRole.replace('_', ' ')})
                    </span>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <span className="rounded bg-mutedSurface px-2 py-0.5 font-mono text-[11px] text-navy">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-ink">
                    {log.summary}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
