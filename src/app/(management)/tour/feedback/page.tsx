'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { TourFeedback } from '@/lib/tourTypes';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { EmptyState, TableSkeleton } from '@/components/ui/Feedback';
import { Star, Send, Copy } from 'lucide-react';

export default function TourFeedbackPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<TourFeedback[]>([]);
  const [loading, setLoading] = useState(true);

  const canWrite = user?.role === 'manager' || user?.role === 'sales_agent';

  const loadFeedback = useCallback(async () => {
    try {
      const data = await apiFetch<TourFeedback[]>('/tour/feedback');
      setItems(data);
    } catch {
      showToast({ type: 'error', title: 'Failed to load feedback' });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadFeedback();
  }, [loadFeedback]);

  const handleLogOutreach = async (id: string) => {
    try {
      await apiFetch(`/tour/feedback/${id}/outreach`, {
        method: 'POST',
        body: JSON.stringify({ note: 'Sent festive holiday package offer' }),
      });
      showToast({ type: 'success', title: 'Repeat offer outreach logged' });
      loadFeedback();
    } catch {
      showToast({ type: 'error', title: 'Failed to log outreach' });
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-borderWarm bg-surface">
        <TableSkeleton rows={4} />
      </div>
    );
  }

  return items.length === 0 ? (
    <EmptyState
      title="No completed trips yet"
      description="Feedback links are automatically generated when a Tour Booking is marked Completed."
    />
  ) : (
    <div className="overflow-x-auto rounded-xl border border-borderWarm bg-surface shadow-card">
      <table className="w-full text-left text-xs sm:text-sm">
        <thead className="border-b border-borderWarm bg-canvas text-[11px] font-semibold uppercase text-inkMuted">
          <tr>
            <th className="px-4 py-3">Booking &amp; Customer</th>
            <th className="px-4 py-3">Rating</th>
            <th className="px-4 py-3">Customer Comments</th>
            <th className="px-4 py-3">Repeat Offers Sent</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-borderWarm">
          {items.map((f) => (
            <tr key={f._id}>
              <td className="px-4 py-3">
                <div className="font-semibold text-ink">{f.bookingId?.title}</div>
                <div className="text-xs text-inkMuted">
                  {f.customerId?.name} ({f.customerId?.phone}) · {f.bookingId?.bookingNumber}
                </div>
              </td>
              <td className="px-4 py-3">
                {f.submittedAt ? (
                  <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                    <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                    {f.rating}/5
                  </span>
                ) : (
                  <span className="text-xs text-inkMuted">Pending</span>
                )}
              </td>
              <td className="px-4 py-3 text-xs text-inkMuted max-w-xs truncate">
                {f.comments || '—'}
              </td>
              <td className="px-4 py-3 text-xs">
                {f.outreachCount} sent {f.lastOutreachNote ? `(${f.lastOutreachNote})` : ''}
              </td>
              <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/feedback/${f.token}`;
                    navigator.clipboard?.writeText(url);
                    showToast({ type: 'success', title: 'Feedback link copied' });
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded border border-borderWarm px-2.5 text-xs font-semibold"
                >
                  <Copy className="h-3 w-3" /> Link
                </button>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => handleLogOutreach(f._id)}
                    className="inline-flex h-8 items-center gap-1 rounded bg-navy px-2.5 text-xs font-semibold text-white"
                  >
                    <Send className="h-3 w-3" /> Log Repeat Offer
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
