'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { TourReportSummary } from '@/lib/tourTypes';
import { TableSkeleton } from '@/components/ui/Feedback';
import {
  Compass,
  Users,
  CalendarClock,
  IndianRupee,
  Wallet,
  TrendingUp,
  MessageSquare,
  FileText,
  Briefcase,
  ArrowRight,
} from 'lucide-react';

const STAGE_LABELS: Record<string, string> = {
  new: 'New',
  contacted: 'Contacted',
  requirement_collected: 'Req Collected',
  itinerary_sent: 'Quote Sent',
  negotiation: 'Negotiation',
  booked: 'Booked',
  lost: 'Lost',
};

export default function TourDashboardPage() {
  const [summary, setSummary] = useState<TourReportSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSummary = useCallback(async () => {
    try {
      const data = await apiFetch<TourReportSummary>('/tour/reports/summary');
      setSummary(data);
    } catch {
      // Handled gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  if (loading || !summary) {
    return (
      <div className="rounded-xl border border-borderWarm bg-surface p-4">
        <TableSkeleton rows={6} />
      </div>
    );
  }

  const { financials } = summary;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borderWarm bg-surface p-5 shadow-card">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy text-white">
            <Compass className="h-5 w-5 text-[#C5A66A]" />
          </div>
          <div>
            <h2 className="font-heading text-lg font-bold text-ink">
              Sharma Tours &amp; Travels — Command Center
            </h2>
            <p className="text-xs text-inkMuted">
              Domestic Packages, WhatsApp Lead Pipeline, Quotes, Vouchers &amp; GST Accounts
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/tour/inbox"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy px-3.5 text-xs font-semibold text-white hover:bg-navy-hover"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            WhatsApp Inbox
          </Link>
          <Link
            href="/tour/leads"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-borderWarm bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-mutedSurface"
          >
            <Users className="h-3.5 w-3.5" />
            Leads CRM
          </Link>
          <Link
            href="/tour/itineraries"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-borderWarm bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-mutedSurface"
          >
            <FileText className="h-3.5 w-3.5" />
            Build Quote
          </Link>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="rounded-xl border border-borderWarm bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-inkMuted">
            <span>Total Leads</span>
            <Users className="h-4 w-4 text-navy" />
          </div>
          <p className="mt-2 text-2xl font-bold text-ink tabular-nums">{summary.totalLeads}</p>
          <p className="mt-1 text-xs text-inkMuted">
            Booked: <b className="text-emerald-700">{summary.pipelineCounts.booked || 0}</b>
          </p>
        </div>

        <div className="rounded-xl border border-borderWarm bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-inkMuted">
            <span>Follow-Ups Due</span>
            <CalendarClock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700 tabular-nums">
            {summary.followUpsDue}
          </p>
          <p className="mt-1 text-xs text-inkMuted">Due within next 7 days</p>
        </div>

        <div className="rounded-xl border border-borderWarm bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-inkMuted">
            <span>Tour Sales</span>
            <IndianRupee className="h-4 w-4 text-navy" />
          </div>
          <p className="mt-2 text-2xl font-bold text-ink tabular-nums">
            ₹{financials.totalSales.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-inkMuted">
            {summary.totalBookings} active booking(s)
          </p>
        </div>

        <div className="rounded-xl border border-borderWarm bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-inkMuted">
            <span>Customer Dues</span>
            <Wallet className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700 tabular-nums">
            ₹{financials.totalReceivables.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-inkMuted">
            Collected: ₹{financials.totalCollected.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="rounded-xl border border-borderWarm bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-inkMuted">
            <span>Est. Net Margin</span>
            <TrendingUp className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">
            ₹{financials.estimatedNetProfit.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-inkMuted">
            Vendor Due: ₹{financials.totalPayablesDue.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Pipeline Funnel */}
      <div className="rounded-xl border border-borderWarm bg-surface p-5 shadow-card">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-heading text-sm font-bold text-ink">Lead Conversion Pipeline</h3>
          <Link href="/tour/leads" className="text-xs font-semibold text-navy hover:underline">
            View Pipeline
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {Object.entries(STAGE_LABELS).map(([key, label]) => (
            <div
              key={key}
              className="rounded-lg border border-borderWarm bg-canvas px-3 py-2.5 text-center"
            >
              <p className="text-[11px] font-semibold uppercase text-inkMuted">{label}</p>
              <p className="mt-1 text-lg font-bold text-ink tabular-nums">
                {summary.pipelineCounts[key] || 0}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Upcoming Departures & Recent Booking P&L */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-borderWarm bg-surface p-5 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-heading text-sm font-bold text-ink">
              <Briefcase className="h-4 w-4 text-navy" />
              Upcoming Departures (Next 7 Days)
            </h3>
            <Link href="/tour/bookings" className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline">
              All Bookings <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {summary.upcomingDepartures.length === 0 ? (
            <p className="py-6 text-center text-xs text-inkMuted">
              No departures scheduled in the next 7 days.
            </p>
          ) : (
            <div className="divide-y divide-borderWarm">
              {summary.upcomingDepartures.map((b) => (
                <Link
                  key={b._id}
                  href={`/tour/bookings/${b._id}`}
                  className="flex items-center justify-between py-2.5 text-xs hover:bg-mutedSurface/40 rounded px-2"
                >
                  <div>
                    <p className="font-semibold text-ink">
                      {b.bookingNumber} · {b.title}
                    </p>
                    <p className="text-inkMuted">
                      {b.customerId?.name} · {b.paxAdults} Adults
                    </p>
                  </div>
                  <span className="font-semibold text-navy tabular-nums">
                    {new Date(b.travelStartDate).toLocaleDateString('en-IN')}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-borderWarm bg-surface p-5 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-heading text-sm font-bold text-ink">Booking-Wise Profit Summary</h3>
            <Link href="/tour/accounts" className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline">
              Accounts &amp; GST <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {summary.bookingProfitList.length === 0 ? (
            <p className="py-6 text-center text-xs text-inkMuted">No confirmed tour bookings yet.</p>
          ) : (
            <div className="divide-y divide-borderWarm text-xs">
              {summary.bookingProfitList.slice(0, 6).map((row) => (
                <div key={row._id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-ink">
                      {row.bookingNumber} · {row.customerName}
                    </p>
                    <p className="text-inkMuted">
                      Sale ₹{row.grandTotal.toLocaleString('en-IN')} · Cost ₹{row.vendorCost.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <span
                    className={`font-bold tabular-nums ${
                      row.profit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {row.profit >= 0 ? '+' : ''}₹{row.profit.toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
