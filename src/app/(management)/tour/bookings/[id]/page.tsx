'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { apiFetch, ApiClientError, API_BASE } from '@/lib/api';
import {
  TourBooking,
  TourFeedback,
  TourInvoice,
  TourPayment,
  TourVendor,
  TourVendorPayable,
  TourVoucher,
} from '@/lib/tourTypes';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton } from '@/components/ui/Feedback';
import { Plus, FileDown, Upload, CheckCircle2, UserPlus } from 'lucide-react';

interface BookingDetailResponse {
  booking: TourBooking;
  vouchers: TourVoucher[];
  invoices: TourInvoice[];
  payments: TourPayment[];
  payables: TourVendorPayable[];
  feedback?: TourFeedback | null;
  summary: {
    grandTotal: number;
    netReceived: number;
    customerDue: number;
    totalVendorCost: number;
    totalVendorPaid: number;
    vendorDue: number;
    estimatedProfit: number;
  };
}

export default function TourBookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [detail, setDetail] = useState<BookingDetailResponse | null>(null);
  const [vendors, setVendors] = useState<TourVendor[]>([]);
  const [loading, setLoading] = useState(true);

  const [voucherModal, setVoucherModal] = useState(false);
  const [paxModal, setPaxModal] = useState(false);

  const [vForm, setVForm] = useState({
    vendorId: '',
    serviceType: 'hotel' as TourVoucher['serviceType'],
    serviceTitle: '',
    hotelName: '',
    roomCategory: 'Deluxe',
    mealPlan: 'MAP',
    roomsCount: 1,
    driverName: '',
    driverPhone: '',
    vehicleNumber: '',
    pickupPoint: '',
    vendorStatus: 'confirmed' as TourVoucher['vendorStatus'],
    confirmationRef: '',
    agreedVendorCost: 0,
  });
  const [paxForm, setPaxForm] = useState({ name: '', age: 30, phone: '', idType: 'aadhar', idNumber: '' });

  const canOperate = ['manager', 'operations'].includes(user?.role || '');

  const loadDetail = useCallback(async () => {
    try {
      const [det, vnd] = await Promise.all([
        apiFetch<BookingDetailResponse>(`/tour/bookings/${id}`),
        apiFetch<TourVendor[]>('/tour/vendors'),
      ]);
      setDetail(det);
      setVendors(vnd);
    } catch {
      showToast({ type: 'error', title: 'Failed to load tour booking' });
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleCreateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(`/tour/bookings/${id}/vouchers`, {
        method: 'POST',
        body: JSON.stringify({ ...vForm, vendorId: vForm.vendorId || null }),
      });
      showToast({ type: 'success', title: 'Service voucher generated' });
      setVoucherModal(false);
      loadDetail();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to create voucher',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const handleAddPassenger = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(`/tour/bookings/${id}/passengers`, {
        method: 'POST',
        body: JSON.stringify(paxForm),
      });
      showToast({ type: 'success', title: 'Traveler added' });
      setPaxModal(false);
      setPaxForm({ name: '', age: 30, phone: '', idType: 'aadhar', idNumber: '' });
      loadDetail();
    } catch {
      showToast({ type: 'error', title: 'Failed to add passenger' });
    }
  };

  const handleUploadDoc = async (file: File) => {
    const body = new FormData();
    body.append('document', file);
    body.append('title', file.name);
    body.append('category', 'ticket');
    try {
      await apiFetch(`/tour/bookings/${id}/documents`, { method: 'POST', body });
      showToast({ type: 'success', title: 'Document uploaded' });
      loadDetail();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Upload failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const handleStatusUpdate = async (status: TourBooking['status']) => {
    try {
      await apiFetch(`/tour/bookings/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast({ type: 'success', title: `Booking status -> ${status}` });
      loadDetail();
    } catch {
      showToast({ type: 'error', title: 'Status update failed' });
    }
  };

  if (loading || !detail) {
    return (
      <div className="rounded-xl border border-borderWarm bg-surface">
        <TableSkeleton rows={6} />
      </div>
    );
  }

  const { booking, vouchers, feedback, summary } = detail;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borderWarm bg-surface p-4 shadow-card">
        <div>
          <span className="font-mono text-xs font-bold text-navy">{booking.bookingNumber}</span>
          <h2 className="font-heading text-lg font-bold text-ink">{booking.title}</h2>
          <p className="text-xs text-inkMuted">
            {booking.customerId?.name} ({booking.customerId?.phone}) ·{' '}
            {new Date(booking.travelStartDate).toLocaleDateString('en-IN')} to{' '}
            {new Date(booking.travelEndDate).toLocaleDateString('en-IN')} · Status:{' '}
            <b className="uppercase">{booking.status}</b>
          </p>
        </div>
        {canOperate && (
          <div className="flex flex-wrap gap-2">
            {booking.status === 'confirmed' && (
              <button
                type="button"
                onClick={() => handleStatusUpdate('in_progress')}
                className="h-8 rounded-lg border border-borderWarm px-3 text-xs font-semibold hover:bg-mutedSurface"
              >
                Start Trip
              </button>
            )}
            {booking.status !== 'completed' && booking.status !== 'cancelled' && (
              <button
                type="button"
                onClick={() => handleStatusUpdate('completed')}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Complete &amp; Gen Feedback
              </button>
            )}
            <button
              type="button"
              onClick={() => setVoucherModal(true)}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-navy px-3 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Issue Voucher
            </button>
          </div>
        )}
      </div>

      {/* Financial Snapshot */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl border border-borderWarm bg-surface p-3.5">
          <p className="text-inkMuted uppercase font-semibold">Selling Total</p>
          <p className="mt-1 text-lg font-bold tabular-nums">₹{summary.grandTotal.toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-xl border border-borderWarm bg-surface p-3.5">
          <p className="text-inkMuted uppercase font-semibold">Customer Due</p>
          <p className="mt-1 text-lg font-bold text-rose-700 tabular-nums">₹{summary.customerDue.toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-xl border border-borderWarm bg-surface p-3.5">
          <p className="text-inkMuted uppercase font-semibold">Vendor Payables</p>
          <p className="mt-1 text-lg font-bold text-amber-700 tabular-nums">₹{summary.totalVendorCost.toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-xl border border-borderWarm bg-surface p-3.5">
          <p className="text-inkMuted uppercase font-semibold">Est. Profit</p>
          <p className="mt-1 text-lg font-bold text-emerald-700 tabular-nums">₹{summary.estimatedProfit.toLocaleString('en-IN')}</p>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>
            <b>Customer Feedback Link Ready:</b> `/feedback/{feedback.token}`
            {feedback.submittedAt ? ` — Rated ${feedback.rating}/5` : ' — Awaiting customer response'}
          </span>
          <a
            href={`/feedback/${feedback.token}`}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-emerald-900 underline"
          >
            Open Feedback Page
          </a>
        </div>
      )}

      {/* Vouchers */}
      <div className="rounded-xl border border-borderWarm bg-surface p-4 shadow-card space-y-3">
        <h3 className="font-heading text-sm font-bold text-ink">
          Vendor Confirmations &amp; Vouchers ({vouchers.length})
        </h3>
        {vouchers.length === 0 ? (
          <p className="text-xs text-inkMuted">No vouchers issued yet for hotel, cab, or guide.</p>
        ) : (
          <div className="divide-y divide-borderWarm text-xs">
            {vouchers.map((v) => (
              <div key={v._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-mono font-bold text-navy">{v.voucherNumber}</span>
                  <span className="ml-2 rounded bg-canvas px-1.5 py-0.5 uppercase border border-borderWarm">
                    {v.serviceType}
                  </span>
                  <span className="ml-2 font-semibold text-ink">{v.serviceTitle}</span>
                  <div className="mt-0.5 text-inkMuted">
                    {v.vendorId?.name || 'Direct'} · Status: <b>{v.vendorStatus}</b>
                    {v.driverName ? ` · Driver: ${v.driverName} (${v.vehicleNumber})` : ''}
                    {v.agreedVendorCost > 0 ? ` · Cost: ₹${v.agreedVendorCost.toLocaleString('en-IN')}` : ''}
                  </div>
                </div>
                <a
                  href={`${API_BASE}/tour/vouchers/${v._id}/pdf`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1 rounded border border-borderWarm px-2.5 font-semibold hover:bg-mutedSurface"
                >
                  <FileDown className="h-3.5 w-3.5" /> Voucher PDF
                </a>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Passengers & Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-borderWarm bg-surface p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-sm font-bold text-ink">Travelers ({booking.passengers.length})</h3>
            <button type="button" onClick={() => setPaxModal(true)} className="inline-flex h-7 items-center gap-1 rounded border border-borderWarm px-2 font-semibold">
              <UserPlus className="h-3 w-3" /> Add Traveler
            </button>
          </div>
          {booking.passengers.map((p) => (
            <div key={p._id} className="rounded bg-canvas px-3 py-2 flex justify-between">
              <span><b>{p.name}</b> ({p.age || '-'}y)</span>
              <span className="text-inkMuted">{p.idType} {p.idNumber}</span>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-borderWarm bg-surface p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-sm font-bold text-ink">Tickets &amp; Documents ({booking.documents.length})</h3>
            <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded border border-borderWarm px-2 font-semibold hover:bg-mutedSurface">
              <Upload className="h-3 w-3" /> Upload File
              <input type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleUploadDoc(f); }} />
            </label>
          </div>
          {booking.documents.map((d) => (
            <div key={d._id} className="rounded bg-canvas px-3 py-2 flex justify-between">
              <span className="font-medium">{d.title}</span>
              <a href={d.url} target="_blank" rel="noreferrer" className="font-semibold text-navy underline">Open</a>
            </div>
          ))}
        </div>
      </div>

      {/* Issue Voucher Modal */}
      <Modal open={voucherModal} onClose={() => setVoucherModal(false)} title="Issue Supplier Voucher">
        <form onSubmit={handleCreateVoucher} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <select value={vForm.serviceType} onChange={(e) => setVForm({ ...vForm, serviceType: e.target.value as TourVoucher['serviceType'] })} className="h-9 rounded border border-borderWarm px-2 text-sm">
              <option value="hotel">Hotel</option><option value="cab">Cab / Driver</option><option value="guide">Guide</option><option value="activity">Activity</option>
            </select>
            <select value={vForm.vendorId} onChange={(e) => setVForm({ ...vForm, vendorId: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm">
              <option value="">Select Supplier</option>
              {vendors.map((v) => <option key={v._id} value={v._id}>{v.name} ({v.category})</option>)}
            </select>
          </div>
          <input required placeholder="Service Title (e.g. 3N Stay at Snow Crest)" value={vForm.serviceTitle} onChange={(e) => setVForm({ ...vForm, serviceTitle: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          {vForm.serviceType === 'hotel' ? (
            <div className="grid grid-cols-3 gap-2">
              <input placeholder="Hotel Name" value={vForm.hotelName} onChange={(e) => setVForm({ ...vForm, hotelName: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm" />
              <input placeholder="Room Type" value={vForm.roomCategory} onChange={(e) => setVForm({ ...vForm, roomCategory: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm" />
              <input placeholder="Meal Plan" value={vForm.mealPlan} onChange={(e) => setVForm({ ...vForm, mealPlan: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm" />
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <input placeholder="Driver / Guide Name" value={vForm.driverName} onChange={(e) => setVForm({ ...vForm, driverName: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm" />
              <input placeholder="Driver Phone" value={vForm.driverPhone} onChange={(e) => setVForm({ ...vForm, driverPhone: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm" />
              <input placeholder="Vehicle No." value={vForm.vehicleNumber} onChange={(e) => setVForm({ ...vForm, vehicleNumber: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm" />
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="Confirmation Ref #" value={vForm.confirmationRef} onChange={(e) => setVForm({ ...vForm, confirmationRef: e.target.value })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
            <input type="number" min={0} placeholder="Agreed Vendor Cost (₹)" value={vForm.agreedVendorCost} onChange={(e) => setVForm({ ...vForm, agreedVendorCost: Number(e.target.value) })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setVoucherModal(false)} className="h-9 rounded-lg border border-borderWarm px-4 text-sm">Cancel</button>
            <button type="submit" className="h-9 rounded-lg bg-navy px-4 text-sm font-semibold text-white">Create Voucher</button>
          </div>
        </form>
      </Modal>

      {/* Add Passenger Modal */}
      <Modal open={paxModal} onClose={() => setPaxModal(false)} title="Add Traveler KYC">
        <form onSubmit={handleAddPassenger} className="space-y-3 text-xs">
          <input required placeholder="Full Name" value={paxForm.name} onChange={(e) => setPaxForm({ ...paxForm, name: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" placeholder="Age" value={paxForm.age} onChange={(e) => setPaxForm({ ...paxForm, age: Number(e.target.value) })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
            <input placeholder="Mobile" value={paxForm.phone} onChange={(e) => setPaxForm({ ...paxForm, phone: e.target.value })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select value={paxForm.idType} onChange={(e) => setPaxForm({ ...paxForm, idType: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm">
              <option value="aadhar">Aadhaar</option><option value="pan">PAN</option><option value="passport">Passport</option><option value="driving_license">Driving License</option>
            </select>
            <input placeholder="ID Number" value={paxForm.idNumber} onChange={(e) => setPaxForm({ ...paxForm, idNumber: e.target.value })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPaxModal(false)} className="h-9 rounded-lg border border-borderWarm px-4 text-sm">Cancel</button>
            <button type="submit" className="h-9 rounded-lg bg-navy px-4 text-sm font-semibold text-white">Save Traveler</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
