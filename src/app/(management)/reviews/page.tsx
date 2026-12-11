'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiFetch } from '@/lib/api';
import { HousekeepingTask } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { PhotoReviewModal } from '@/components/housekeeping/PhotoReviewModal';
import { TableSkeleton, EmptyState } from '@/components/ui/Feedback';
import { Camera } from 'lucide-react';

export default function ReviewsPage() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<HousekeepingTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusTab, setStatusTab] = useState<string>('submitted');
  const [selectedTask, setSelectedTask] = useState<HousekeepingTask | null>(null);

  const isManager = user?.role === 'manager';

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const q = statusTab ? `?status=${statusTab}` : '';
      const data = await apiFetch<HousekeepingTask[]>(`/housekeeping${q}`);
      setTasks(data);
    } finally {
      setLoading(false);
    }
  }, [statusTab]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const tabs = [
    { id: 'submitted', label: 'Awaiting Review' },
    { id: 'approved', label: 'Approved' },
    { id: 'rejected', label: 'Rejected' },
    { id: 'in_progress', label: 'In Progress' },
    { id: 'pending', label: 'Pending Start' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-borderWarm bg-surface p-3 shadow-card">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusTab(tab.id)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
              statusTab === tab.id
                ? 'bg-navy text-white'
                : 'bg-mutedSurface text-inkMuted hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-lg border border-borderWarm bg-surface">
          <TableSkeleton rows={5} />
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          title="No housekeeping tasks in this queue"
          description="Tasks appear automatically when guests check out or rooms enter Cleaning."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-borderWarm bg-surface shadow-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-borderWarm bg-mutedSurface text-xs font-semibold uppercase tracking-wide text-inkMuted">
              <tr>
                <th className="px-4 py-3">Room</th>
                <th className="px-4 py-3">Staff</th>
                <th className="px-4 py-3">Cycle</th>
                <th className="px-4 py-3">Photos</th>
                <th className="px-4 py-3">Submitted / Updated</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {tasks.map((t) => (
                <tr key={t._id} className="hover:bg-mutedSurface/40">
                  <td className="px-4 py-3 font-semibold text-navy">
                    Room {t.roomId?.roomNumber}{' '}
                    <span className="text-xs font-normal text-inkMuted">
                      (Floor {t.roomId?.floor})
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink">
                    {t.acceptedBy?.name || t.assignedTo?.name || 'Unassigned'}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-inkMuted">
                    #{t.submissionCycle}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-ink">
                    {t.uploadedCount} / {t.requiredCount}
                  </td>
                  <td className="px-4 py-3 text-xs text-inkMuted">
                    {t.submittedAt
                      ? new Date(t.submittedAt).toLocaleString('en-IN')
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-red-700 max-w-xs truncate">
                    {t.rejectionReason || '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedTask(t)}
                      disabled={t.photos.length === 0}
                      className="inline-flex items-center gap-1.5 rounded-md bg-navy px-3 py-1.5 text-xs font-medium text-white hover:bg-navy-hover disabled:opacity-40"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      {t.status === 'submitted' && isManager
                        ? 'Review Gallery'
                        : 'View Photos'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PhotoReviewModal
        task={selectedTask}
        readOnly={!isManager}
        onClose={() => setSelectedTask(null)}
        onReviewed={loadTasks}
      />
    </div>
  );
}
