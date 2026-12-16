'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { API_BASE } from '@/lib/api';
import { CheckCircle2, FileDown, XCircle, Calendar, Users } from 'lucide-react';

interface PublicQuotePayload {
  agency: { name: string; phone: string; email: string; address: string };
  itinerary: { code: string; title: string; nights: number; daysCount: number; packageCategory: string; highlights?: string };
  quote: {
    versionNumber: number;
    shareToken: string;
    status: string;
    validTill?: string;
    paxAdults: number;
    paxChildren: number;
    pricingMode: string;
    taxableAmount: number;
    gstPercent: number;
    gstAmount: number;
    sellingPriceTotal: number;
    sellingPricePerPerson: number;
    inclusions: string[];
    exclusions: string[];
    terms: string;
    cancellationPolicy: string;
    paymentSchedule: Array<{ label: string; amount: number; dueDescription: string }>;
    days: Array<{
      dayNumber: number;
      title: string;
      summary?: string;
      mealsIncluded?: string;
      items: Array<{ itemType: string; title: string; roomCategory?: string; mealPlan?: string }>;
    }>;
  };
}

export default function PublicQuotePage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<PublicQuotePayload | null>(null);
  const [error, setError] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadQuote = async () => {
    try {
      const res = await fetch(`${API_BASE}/tour/public/quotes/${token}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Quotation not found');
      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load quotation');
    }
  };

  useEffect(() => {
    loadQuote();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleRespond = async (action: 'accept' | 'reject') => {
    setSubmitting(true);
    try {
      await fetch(`${API_BASE}/tour/public/quotes/${token}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, comment }),
      });
      await loadQuote();
    } finally {
      setSubmitting(false);
    }
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9] p-6">
        <div className="max-w-md rounded-xl border bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">Quotation Unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9] text-sm text-slate-500">
        Loading your itinerary...
      </div>
    );
  }

  const { agency, itinerary, quote } = data;

  return (
    <div className="min-h-screen bg-[#F4F6F9] py-8 px-4">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <div className="rounded-2xl bg-[#172C46] p-6 text-white shadow-md flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#C5A66A]">
              {agency.name}
            </p>
            <h1 className="mt-1 text-2xl font-bold">{itinerary.title}</h1>
            <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-200">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> {itinerary.nights} Nights / {itinerary.daysCount} Days
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" /> {quote.paxAdults} Adults{quote.paxChildren ? `, ${quote.paxChildren} Children` : ''}
              </span>
              <span>Quote V{quote.versionNumber} · {quote.status.toUpperCase()}</span>
            </div>
          </div>

          <a
            href={`${API_BASE}/tour/public/quotes/${quote.shareToken}/pdf`}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#C5A66A] px-4 text-xs font-bold text-[#172C46]"
          >
            <FileDown className="h-4 w-4" /> Download PDF
          </a>
        </div>

        {/* Pricing Card (Customer-only totals, zero internal costs) */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase font-semibold text-slate-500">Total Package Quotation</p>
            <p className="text-3xl font-bold text-[#172C46] tabular-nums">
              ₹{quote.sellingPriceTotal.toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-slate-500">
              Incl. {quote.gstPercent}% GST (₹{quote.gstAmount.toLocaleString('en-IN')}) ·{' '}
              {quote.pricingMode === 'per_group'
                ? 'Total Group Price'
                : `₹${quote.sellingPricePerPerson.toLocaleString('en-IN')} per adult`}
            </p>
          </div>
          {quote.status !== 'accepted' && quote.status !== 'rejected' ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Any comment or change request..."
                className="h-9 rounded-lg border border-slate-300 px-3 text-xs"
              />
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleRespond('accept')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white"
              >
                <CheckCircle2 className="h-4 w-4" /> Accept Quote
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleRespond('reject')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 text-xs font-semibold text-rose-700"
              >
                <XCircle className="h-4 w-4" /> Request Revision
              </button>
            </div>
          ) : (
            <span className="rounded-full bg-emerald-100 px-4 py-1.5 text-xs font-bold uppercase text-emerald-800">
              Quote {quote.status}
            </span>
          )}
        </div>

        {/* Day-Wise Itinerary */}
        <div className="space-y-3">
          {quote.days.map((d) => (
            <div key={d.dayNumber} className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-slate-900">
                  Day {d.dayNumber}: {d.title}
                </h2>
                {d.mealsIncluded && (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    Meals: {d.mealsIncluded}
                  </span>
                )}
              </div>
              {d.summary && <p className="text-sm text-slate-600">{d.summary}</p>}
              {d.items.length > 0 && (
                <ul className="pt-1 space-y-1 text-xs text-slate-700">
                  {d.items.map((it, idx) => (
                    <li key={idx}>
                      • <b className="uppercase">{it.itemType}:</b> {it.title}
                      {it.roomCategory ? ` (${it.roomCategory} · ${it.mealPlan})` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>

        {/* Inclusions, Exclusions & Terms */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
            <h3 className="font-bold uppercase text-emerald-800">Inclusions</h3>
            <ul className="space-y-1 text-slate-600">
              {quote.inclusions.map((x, i) => <li key={i}>+ {x}</li>)}
            </ul>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
            <h3 className="font-bold uppercase text-rose-800">Exclusions</h3>
            <ul className="space-y-1 text-slate-600">
              {quote.exclusions.map((x, i) => <li key={i}>- {x}</li>)}
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-600 space-y-2">
          <p><b>Terms:</b> {quote.terms}</p>
          <p><b>Cancellation Policy:</b> {quote.cancellationPolicy}</p>
          <p className="text-slate-400">Questions? Contact {agency.name} · {agency.phone} · {agency.email}</p>
        </div>
      </div>
    </div>
  );
}
