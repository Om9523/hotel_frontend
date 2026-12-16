'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { API_BASE } from '@/lib/api';
import { Star } from 'lucide-react';

export default function PublicFeedbackPage() {
  const { token } = useParams<{ token: string }>();
  const [info, setInfo] = useState<{ bookingId?: { title: string; bookingNumber: string }; customerId?: { name: string }; submittedAt?: string; rating?: number } | null>(null);
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/tour/public/feedback/${token}`)
      .then((r) => r.json())
      .then((j) => {
        if (j.data) {
          setInfo(j.data);
          if (j.data.submittedAt) setSubmitted(true);
        }
      })
      .catch(() => {});
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch(`${API_BASE}/tour/public/feedback/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating, comments }),
    });
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9] p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <p className="text-xs font-bold uppercase tracking-wider text-[#C5A66A]">
          Sharma Tours &amp; Travels
        </p>
        <h1 className="text-xl font-bold text-[#172C46]">
          How was your trip{info?.customerId?.name ? `, ${info.customerId.name}` : ''}?
        </h1>
        {info?.bookingId && (
          <p className="text-xs text-slate-500">
            {info.bookingId.title} ({info.bookingId.bookingNumber})
          </p>
        )}

        {submitted ? (
          <div className="rounded-lg bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
            Thank you for sharing your valuable feedback! We look forward to planning your next holiday.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className="p-1"
                >
                  <Star
                    className={`h-7 w-7 ${
                      n <= rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Tell us about your hotels, cab, and overall experience..."
              className="w-full rounded-lg border border-slate-300 p-3 text-sm"
            />
            <button
              type="submit"
              className="h-10 w-full rounded-lg bg-[#172C46] text-sm font-semibold text-white"
            >
              Submit Feedback
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
