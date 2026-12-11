'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, ApiClientError } from '@/lib/api';
import { HousekeepingTask } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { STAFF_TEXT } from '@/lib/i18n';
import { EmptyState, TableSkeleton } from '@/components/ui/Feedback';
import { AlertTriangle, Camera, CheckCircle2, Clock } from 'lucide-react';

export default function StaffTasksPage() {
  const { lang } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const t = STAFF_TEXT[lang];

  const [tasks, setTasks] = useState<HousekeepingTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [startingId, setStartingId] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    try {
      const data = await apiFetch<HousekeepingTask[]>('/housekeeping');
      setTasks(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const handleStartOrOpen = async (task: HousekeepingTask) => {
    if (task.status === 'in_progress' || task.status === 'submitted') {
      router.push(`/tasks/${task._id}`);
      return;
    }

    setStartingId(task._id);
    try {
      await apiFetch(`/housekeeping/${task._id}/start`, { method: 'POST' });
      router.push(`/tasks/${task._id}`);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Unable to start task',
        description: err instanceof ApiClientError ? err.message : 'Try again',
      });
      setStartingId(null);
    }
  };

  const activeTasks = tasks.filter((item) =>
    ['pending', 'in_progress', 'rejected', 'submitted'].includes(item.status)
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-navy">{t.myTasks}</h1>
        <span className="rounded-full bg-mutedSurface px-3 py-1 text-xs font-semibold text-ink tabular-nums">
          {activeTasks.length}
        </span>
      </div>

      {loading ? (
        <div className="rounded-lg border border-borderWarm bg-surface">
          <TableSkeleton rows={3} />
        </div>
      ) : activeTasks.length === 0 ? (
        <EmptyState title={t.noTasks} />
      ) : (
        <div className="space-y-3">
          {activeTasks.map((task) => (
            <div
              key={task._id}
              className="rounded-lg border border-borderWarm bg-surface p-4 shadow-card space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xl font-bold text-navy tabular-nums">
                    {t.room} {task.roomId?.roomNumber}
                  </p>
                  <p className="text-xs text-inkMuted">
                    {t.floor} {task.roomId?.floor} · {task.roomId?.type}
                  </p>
                </div>

                {task.status === 'submitted' ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
                    <Clock className="h-3.5 w-3.5" />
                    Awaiting Review
                  </span>
                ) : task.status === 'rejected' ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-800">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Rejected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                    {task.uploadedCount} / {task.requiredCount}
                  </span>
                )}
              </div>

              {task.status === 'rejected' && task.rejectionReason && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
                  <p className="font-semibold">{t.rejectedReason}:</p>
                  <p className="mt-0.5">{task.rejectionReason}</p>
                </div>
              )}

              {task.status === 'submitted' ? (
                <div className="flex items-center gap-2 rounded-md bg-blue-50 px-3 py-3 text-xs font-medium text-blue-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>5/5 photos submitted. Manager will review shortly.</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleStartOrOpen(task)}
                  disabled={startingId === task._id}
                  className="flex w-full min-h-[50px] items-center justify-center gap-2 rounded-lg bg-brass px-4 text-sm font-semibold text-white hover:bg-brass-light active:scale-[0.99] transition disabled:opacity-60"
                >
                  <Camera className="h-4 w-4" />
                  <span>
                    {startingId === task._id
                      ? 'Opening...'
                      : task.status === 'in_progress'
                      ? `${t.continueUpload} (${task.uploadedCount}/5)`
                      : t.startCleaning}
                  </span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
