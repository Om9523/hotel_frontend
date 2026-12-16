'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { TourBooking } from '@/lib/tourTypes';
import { useToast } from '@/context/ToastContext';
import { EmptyState, TableSkeleton } from '@/components/ui/Feedback';
import { Search, Briefcase } from 'lucide-react';

export default function TourBookingsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<TourBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadBookings = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      const data = await apiFetch<TourBooking[]>(`/tour/bookings${params.size ? `?${params}` : ''}`);
      setBookings(data);
    } catch {
      showToast({ type: 'error', title: 'Failed to load tour bookings' });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, showToast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-inkMuted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search booking # or package..."
              className="h-9 w-64 rounded-lg border border-borderWarm bg-surface pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-borderWarm bg-surface px-3 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-borderWarm bg-surface">
          <TableSkeleton rows={5} />
        </div>
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No confirmed tour bookings yet"
          description="Convert an accepted quote from Itineraries & Quotes to create a tour booking."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-borderWarm bg-surface shadow-card">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-borderWarm bg-canvas text-[11px] font-semibold uppercase text-inkMuted">
              <tr>
                <th className="px-4 py-3">Booking #</th>
                <th className="px-4 py-3">Customer &amp; Tour</th>
                <th className="px-4 py-3">Travel Dates</th>
                <th className="px-4 py-3">Total / Dues</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Operations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {bookings.map((b) => (
                <tr key={b._id} className="hover:bg-mutedSurface/40">
                  <td className="px-4 py-3 font-mono font-bold text-navy">{b.bookingNumber}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-ink">{b.title}</div>
                    <div className="text-xs text-inkMuted">
                      {b.customerId?.name} ({b.customerId?.phone}) · {b.paxAdults}A
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums">
                    {new Date(b.travelStartDate).toLocaleDateString('en-IN')} -&gt;{' '}
                    {new Date(b.travelEndDate).toLocaleDateString('en-IN')}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums">
                    <div className="font-bold text-ink">
                      ₹{b.grandTotal.toLocaleString('en-IN')}
                    </div>
                    <div className={(b.balanceDue || 0) > 0 ? 'text-rose-700 font-semibold' : 'text-emerald-700'}>
                      {(b.balanceDue || 0) > 0
                        ? `Due ₹${(b.balanceDue || 0).toLocaleString('en-IN')}`
                        : 'Paid'}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full border border-borderWarm bg-canvas px-2.5 py-0.5 text-[11px] font-semibold uppercase">
                      {b.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/tour/bookings/${b._id}`}
                      className="inline-flex h-8 items-center gap-1 rounded-md bg-navy px-3 text-xs font-semibold text-white hover:bg-navy-hover"
                    >
                      <Briefcase className="h-3.5 w-3.5" />
                      Manage Ops
                    </Link>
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
