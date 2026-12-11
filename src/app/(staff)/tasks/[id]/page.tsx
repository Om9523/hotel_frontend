'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiFetch, ApiClientError } from '@/lib/api';
import { HousekeepingTask, PhotoType } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { compressImage } from '@/lib/imageCompress';
import { STAFF_TEXT } from '@/lib/i18n';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Loader2,
  AlertTriangle,
} from 'lucide-react';

const PHOTO_SLOTS: PhotoType[] = [
  'washroom',
  'bed',
  'top_to_bottom',
  'dustbin',
  'curtain',
];

export default function TaskUploadPage() {
  const { id } = useParams<{ id: string }>();
  const { lang } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const t = STAFF_TEXT[lang];

  const [task, setTask] = useState<HousekeepingTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploadingSlot, setUploadingSlot] = useState<PhotoType | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadTask = useCallback(async () => {
    try {
      const data = await apiFetch<HousekeepingTask>(`/housekeeping/${id}`);
      setTask(data);
    } catch {
      showToast({ type: 'error', title: 'Task not found' });
      router.replace('/tasks');
    } finally {
      setLoading(false);
    }
  }, [id, router, showToast]);

  useEffect(() => {
    loadTask();
  }, [loadTask]);

  const handleFileChange = async (
    photoType: PhotoType,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !task) return;

    setUploadingSlot(photoType);
    try {
      const compressed = await compressImage(file);
      const formData = new FormData();
      formData.append('photoType', photoType);
      formData.append('photo', compressed);

      await apiFetch(`/housekeeping/${task._id}/photos`, {
        method: 'POST',
        body: formData,
      });

      showToast({
        type: 'success',
        title: `${t[`photo_${photoType}`]} uploaded`,
      });
      await loadTask();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Upload failed',
        description: err instanceof ApiClientError ? err.message : 'Could not upload photo',
      });
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleSubmitTask = async () => {
    if (!task) return;
    setSubmitting(true);
    try {
      await apiFetch(`/housekeeping/${task._id}/submit`, { method: 'POST' });
      showToast({
        type: 'success',
        title: `Room ${task.roomId?.roomNumber} submitted for review`,
        description: 'Manager has been notified.',
      });
      router.replace('/tasks');
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Submit failed',
        description: err instanceof ApiClientError ? err.message : 'Ensure all 5 photos are uploaded',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !task) {
    return <div className="py-10 text-center text-sm text-inkMuted">Loading...</div>;
  }

  const photoMap = new Map(task.photos.map((p) => [p.photoType, p]));
  const uploadedCount = photoMap.size;
  const isComplete = uploadedCount === 5;
  const pct = Math.round((uploadedCount / 5) * 100);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/tasks"
          className="flex h-11 w-11 items-center justify-center rounded-md border border-borderWarm bg-surface text-ink"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-lg font-bold text-navy tabular-nums">
            {t.room} {task.roomId?.roomNumber}
          </h1>
          <p className="text-xs text-inkMuted">
            {t.floor} {task.roomId?.floor} · {task.roomId?.type}
          </p>
        </div>
      </div>

      {task.rejectionReason && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">{t.rejectedReason}:</p>
            <p>{task.rejectionReason}</p>
          </div>
        </div>
      )}

      {/* Progress Bar */}
      <div className="rounded-lg border border-borderWarm bg-surface p-4 shadow-card">
        <div className="flex items-center justify-between text-sm font-semibold">
          <span className="text-navy tabular-nums">
            {uploadedCount}/5 {t.uploadedProgress}
          </span>
          <span className="text-xs text-inkMuted tabular-nums">{pct}%</span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-mutedSurface">
          <div
            className="animate-bar-grow h-full bg-brass transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* 5 Required Photo Slots */}
      <div className="space-y-3">
        {PHOTO_SLOTS.map((slot) => {
          const uploaded = photoMap.get(slot);
          const isUploading = uploadingSlot === slot;

          return (
            <div
              key={slot}
              className={`rounded-lg border p-3.5 bg-surface shadow-card transition ${
                uploaded ? 'border-emerald-300' : 'border-borderWarm'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {uploaded ? (
                    <img
                      src={uploaded.url}
                      alt={slot}
                      className="h-14 w-14 rounded-md object-cover border border-borderWarm shrink-0"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-md bg-mutedSurface text-inkMuted shrink-0">
                      <Camera className="h-5 w-5" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {t[`photo_${slot}`]}
                    </p>
                    {uploaded ? (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Uploaded
                      </p>
                    ) : (
                      <p className="mt-0.5 text-xs text-inkMuted">Required</p>
                    )}
                  </div>
                </div>

                <label
                  className={`inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-1.5 rounded-md px-4 text-xs font-semibold transition shrink-0 ${
                    uploaded
                      ? 'border border-borderWarm bg-mutedSurface text-ink'
                      : 'bg-navy text-white'
                  } ${isUploading ? 'opacity-60 pointer-events-none' : ''}`}
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>...</span>
                    </>
                  ) : (
                    <>
                      <Camera className="h-4 w-4" />
                      <span>{uploaded ? t.retake : t.capture}</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    disabled={isUploading || task.status === 'submitted'}
                    onChange={(e) => handleFileChange(slot, e)}
                  />
                </label>
              </div>
            </div>
          );
        })}
      </div>

      {/* Submit Button (Locked until 5/5) */}
      <div className="pt-2">
        <button
          type="button"
          onClick={handleSubmitTask}
          disabled={!isComplete || submitting || task.status === 'submitted'}
          className="w-full min-h-[54px] rounded-md bg-emerald-700 px-4 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:bg-slate-300 disabled:text-inkMuted"
        >
          {submitting ? 'Submitting...' : t.submitForReview}
        </button>
        {!isComplete && (
          <p className="mt-1.5 text-center text-xs text-inkMuted">
            {t.all5Required}
          </p>
        )}
      </div>
    </div>
  );
}
