'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { apiFetch, ApiClientError, downloadAuthenticatedPdf } from '@/lib/api';
import {
  TourBooking,
  TourFeedback,
  TourInvoice,
  TourPayment,
  TourVendor,
  TourVendorPayable,
  TourVendorScheduleResponse,
  TourVoucher,
} from '@/lib/tourTypes';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton } from '@/components/ui/Feedback';
import {
  Plus,
  FileDown,
  Upload,
  CheckCircle2,
  UserPlus,
  IndianRupee,
  Receipt,
  FileText,
  Pencil,
  MessageCircle,
  MapPin,
  CalendarClock,
  AlertTriangle,
} from 'lucide-react';
import {
  buildVoucherClientWhatsAppUrl,
  buildVoucherDriverWhatsAppUrl,
} from '@/lib/whatsappShare';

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
  const [editingVoucherId, setEditingVoucherId] = useState<string | null>(null);
  const [vendorSchedule, setVendorSchedule] = useState<TourVendorScheduleResponse | null>(null);
  const [allowMultipleFromVendor, setAllowMultipleFromVendor] = useState(false);
  const [showQuickVendor, setShowQuickVendor] = useState(false);
  const [quickVendorForm, setQuickVendorForm] = useState({
    name: '',
    category: 'transport' as TourVendor['category'],
    contactPerson: '',
    phone: '',
    city: '',
  });
  const [paxModal, setPaxModal] = useState(false);
  const [payModal, setPayModal] = useState(false);
  const [invModal, setInvModal] = useState(false);
  const [submittingPay, setSubmittingPay] = useState(false);
  const [submittingInv, setSubmittingInv] = useState(false);

  const [vForm, setVForm] = useState({
    vendorId: '',
    serviceType: 'hotel' as TourVoucher['serviceType'],
    serviceTitle: '',
    serviceDateFrom: '',
    serviceDateTo: '',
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
    specialInstructions: '',
  });
  const [paxForm, setPaxForm] = useState({ name: '', age: 30, phone: '', idType: 'aadhar', idNumber: '' });
  const [payForm, setPayForm] = useState({
    direction: 'received' as 'received' | 'refund',
    milestoneLabel: 'Advance',
    amount: 0,
    method: 'upi' as 'upi' | 'cash' | 'bank_transfer' | 'card' | 'cheque',
    referenceNumber: '',
    notes: '',
  });
  const [invForm, setInvForm] = useState({
    customerGstin: '',
    placeOfSupplyState: 'Delhi',
    gstPercent: 5,
    notes: '',
  });

  const canOperate = ['manager', 'operations'].includes(user?.role || '');
  const canBill = ['manager', 'accounts', 'sales_agent'].includes(user?.role || '');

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

  useEffect(() => {
    if (!voucherModal) return;
    const from = vForm.serviceDateFrom || (detail?.booking.travelStartDate ? new Date(detail.booking.travelStartDate).toISOString().slice(0, 10) : '');
    const to = vForm.serviceDateTo || (detail?.booking.travelEndDate ? new Date(detail.booking.travelEndDate).toISOString().slice(0, 10) : '');
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    apiFetch<TourVendorScheduleResponse>(`/tour/vendors/schedule?${params.toString()}`)
      .then((res) => setVendorSchedule(res))
      .catch(() => {});
  }, [voucherModal, vForm.serviceDateFrom, vForm.serviceDateTo, detail?.booking.travelStartDate, detail?.booking.travelEndDate]);

  const openNewVoucherModal = (defaultType: TourVoucher['serviceType'] = 'hotel') => {
    setEditingVoucherId(null);
    setAllowMultipleFromVendor(false);
    setShowQuickVendor(false);
    setVForm({
      vendorId: '',
      serviceType: defaultType,
      serviceTitle: '',
      serviceDateFrom: detail?.booking.travelStartDate
        ? new Date(detail.booking.travelStartDate).toISOString().slice(0, 10)
        : '',
      serviceDateTo: detail?.booking.travelEndDate
        ? new Date(detail.booking.travelEndDate).toISOString().slice(0, 10)
        : '',
      hotelName: '',
      roomCategory: 'Deluxe',
      mealPlan: 'MAP',
      roomsCount: 1,
      driverName: '',
      driverPhone: '',
      vehicleNumber: '',
      pickupPoint: '',
      vendorStatus: 'confirmed',
      confirmationRef: '',
      agreedVendorCost: 0,
      specialInstructions: '',
    });
    setVoucherModal(true);
  };

  const openEditVoucherModal = (v: TourVoucher) => {
    setEditingVoucherId(v._id);
    setAllowMultipleFromVendor(false);
    setShowQuickVendor(false);
    setVForm({
      vendorId: v.vendorId?._id || '',
      serviceType: v.serviceType,
      serviceTitle: v.serviceTitle || '',
      serviceDateFrom: v.serviceDateFrom ? new Date(v.serviceDateFrom).toISOString().slice(0, 10) : '',
      serviceDateTo: v.serviceDateTo ? new Date(v.serviceDateTo).toISOString().slice(0, 10) : '',
      hotelName: v.hotelName || '',
      roomCategory: v.roomCategory || '',
      mealPlan: v.mealPlan || '',
      roomsCount: v.roomsCount ?? 1,
      driverName: v.driverName || '',
      driverPhone: v.driverPhone || '',
      vehicleNumber: v.vehicleNumber || '',
      pickupPoint: v.pickupPoint || '',
      vendorStatus: v.vendorStatus || 'confirmed',
      confirmationRef: v.confirmationRef || '',
      agreedVendorCost: v.agreedVendorCost || 0,
      specialInstructions: v.specialInstructions || '',
    });
    setVoucherModal(true);
  };

  const handleSaveQuickVendor = async () => {
    if (!quickVendorForm.name.trim()) {
      showToast({ type: 'error', title: 'Supplier name is required' });
      return;
    }
    try {
      const created = await apiFetch<TourVendor>('/tour/vendors', {
        method: 'POST',
        body: JSON.stringify(quickVendorForm),
      });
      setVendors((prev) => [...prev, created]);
      setVForm((prev) => ({ ...prev, vendorId: created._id }));
      setQuickVendorForm({ name: '', category: 'transport', contactPerson: '', phone: '', city: '' });
      setShowQuickVendor(false);
      showToast({ type: 'success', title: `Supplier "${created.name}" added` });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to add supplier',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const handleSaveVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...vForm,
      vendorId: vForm.vendorId || null,
      serviceDateFrom: vForm.serviceDateFrom || null,
      serviceDateTo: vForm.serviceDateTo || null,
      allowMultipleFromVendor,
    };
    try {
      if (editingVoucherId) {
        await apiFetch(`/tour/vouchers/${editingVoucherId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast({ type: 'success', title: 'Voucher & dispatch details updated' });
      } else {
        await apiFetch(`/tour/bookings/${id}/vouchers`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast({ type: 'success', title: 'Service voucher generated' });
      }
      setVoucherModal(false);
      setEditingVoucherId(null);
      loadDetail();
    } catch (err) {
      showToast({
        type: 'error',
        title: editingVoucherId ? 'Failed to update voucher' : 'Failed to create voucher',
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

  const openPayModal = () => {
    if (!detail) return;
    setPayForm({
      direction: 'received',
      milestoneLabel: detail.summary.netReceived > 0 ? 'Balance' : 'Advance',
      amount: detail.summary.customerDue > 0 ? detail.summary.customerDue : 0,
      method: 'upi',
      referenceNumber: '',
      notes: '',
    });
    setPayModal(true);
  };

  const openInvModal = () => {
    if (!detail) return;
    setInvForm({
      customerGstin: detail.booking.customerId?.gstin || '',
      placeOfSupplyState: detail.booking.customerId?.state || 'Delhi',
      gstPercent: detail.booking.gstPercent ?? 5,
      notes: '',
    });
    setInvModal(true);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingPay(true);
    try {
      const payment = await apiFetch<TourPayment>('/tour/payments', {
        method: 'POST',
        body: JSON.stringify({ ...payForm, bookingId: id }),
      });
      showToast({
        type: 'success',
        title: `Receipt ${payment.receiptNumber} saved`,
        description: 'Customer due updated and synced to Accounts & GST.',
      });
      setPayModal(false);
      await loadDetail();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Payment failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingInv(true);
    try {
      const invoice = await apiFetch<TourInvoice>('/tour/invoices', {
        method: 'POST',
        body: JSON.stringify({
          bookingId: id,
          customerGstin: invForm.customerGstin,
          placeOfSupplyState: invForm.placeOfSupplyState,
          gstPercent: Number(invForm.gstPercent),
          notes: invForm.notes,
        }),
      });
      showToast({
        type: 'success',
        title: `Tax Invoice ${invoice.invoiceNumber} generated`,
        description: 'Synced to Accounts & GST.',
      });
      setInvModal(false);
      await loadDetail();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Invoice generation failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setSubmittingInv(false);
    }
  };

  const handleDownloadPdf = async (path: string, filename: string) => {
    try {
      await downloadAuthenticatedPdf(path, filename);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'PDF download failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  if (loading || !detail) {
    return (
      <div className="rounded-xl border border-borderWarm bg-surface">
        <TableSkeleton rows={6} />
      </div>
    );
  }

  const { booking, vouchers, invoices, payments, feedback, summary } = detail;
  const previewInvoiceTaxable = booking.taxableAmount || booking.grandTotal;
  const previewInvoiceGstAmount = Math.round(previewInvoiceTaxable * (Number(invForm.gstPercent || 0) / 100));
  const previewInvoiceTotal = previewInvoiceTaxable + previewInvoiceGstAmount;

  // Live conflict evaluation for currently selected vendor/vehicle/driver in Voucher modal
  const normalizedVehInput = vForm.vehicleNumber.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const normalizedPhoneInput = vForm.driverPhone.replace(/\D/g, '').slice(-10);
  const allOverlappingAssignments = [
    ...(vendorSchedule?.vendors || []).flatMap((entry) =>
      entry.overlappingAssignments.filter((a) => a.voucherId !== editingVoucherId)
    ),
    ...(vendorSchedule?.driverVehicles || []).flatMap((drv) =>
      drv.overlappingAssignments.filter((a) => a.voucherId !== editingVoucherId)
    ),
  ];
  const hardVehicleConflict = normalizedVehInput
    ? allOverlappingAssignments.find(
        (a) => a.vehicleNumber.toUpperCase().replace(/[^A-Z0-9]/g, '') === normalizedVehInput
      )
    : undefined;
  const hardDriverConflict = normalizedPhoneInput.length >= 10
    ? allOverlappingAssignments.find(
        (a) => a.driverPhone.replace(/\D/g, '').slice(-10) === normalizedPhoneInput
      )
    : undefined;
  const selectedVendorEntry = (vendorSchedule?.vendors || []).find(
    (entry) => entry.vendor._id === vForm.vendorId
  );
  const selectedVendorOverlaps = (selectedVendorEntry?.overlappingAssignments || []).filter(
    (a) => a.voucherId !== editingVoucherId
  );
  const hardGuideConflict =
    vForm.serviceType === 'guide' && selectedVendorOverlaps.length > 0
      ? selectedVendorOverlaps[0]
      : undefined;
  const requiresSeparateTeamConfirm =
    vForm.serviceType !== 'hotel' &&
    vForm.serviceType !== 'guide' &&
    selectedVendorOverlaps.length > 0 &&
    !hardVehicleConflict &&
    !hardDriverConflict;
  const hasBlockingConflict =
    vForm.vendorStatus !== 'cancelled' &&
    Boolean(
      hardVehicleConflict ||
        hardDriverConflict ||
        hardGuideConflict ||
        (requiresSeparateTeamConfirm && !allowMultipleFromVendor)
    );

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
        {(canOperate || canBill) && (
          <div className="flex flex-wrap gap-2">
            {canBill && (
              <>
                <button
                  type="button"
                  onClick={openPayModal}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <IndianRupee className="h-3.5 w-3.5" /> Record Payment
                </button>
                <button
                  type="button"
                  onClick={openInvModal}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-navy bg-surface px-3 text-xs font-semibold text-navy hover:bg-canvas"
                >
                  <FileText className="h-3.5 w-3.5" /> Generate GST Invoice
                </button>
              </>
            )}
            {canOperate && booking.status === 'confirmed' && (
              <button
                type="button"
                onClick={() => handleStatusUpdate('in_progress')}
                className="h-8 rounded-lg border border-borderWarm px-3 text-xs font-semibold hover:bg-mutedSurface"
              >
                Start Trip
              </button>
            )}
            {canOperate && booking.status !== 'completed' && booking.status !== 'cancelled' && (
              <button
                type="button"
                onClick={() => handleStatusUpdate('completed')}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Complete &amp; Gen Feedback
              </button>
            )}
            {canOperate && (
              <button
                type="button"
                onClick={() => openNewVoucherModal('cab')}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-navy px-3 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Issue Voucher
              </button>
            )}
          </div>
        )}
      </div>

      {/* Financial Snapshot */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        <div className="rounded-xl border border-borderWarm bg-surface p-3.5">
          <p className="text-inkMuted uppercase font-semibold">Selling Total</p>
          <p className="mt-1 text-lg font-bold tabular-nums">₹{summary.grandTotal.toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-xl border border-borderWarm bg-surface p-3.5">
          <p className="text-inkMuted uppercase font-semibold">Received ({payments.length})</p>
          <p className="mt-1 text-lg font-bold text-emerald-700 tabular-nums">₹{summary.netReceived.toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-xl border border-borderWarm bg-surface p-3.5">
          <p className="text-inkMuted uppercase font-semibold">Customer Due</p>
          <p className={`mt-1 text-lg font-bold tabular-nums ${summary.customerDue > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            ₹{summary.customerDue.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-xl border border-borderWarm bg-surface p-3.5">
          <p className="text-inkMuted uppercase font-semibold">Vendor Payables</p>
          <p className="mt-1 text-lg font-bold text-amber-700 tabular-nums">₹{summary.totalVendorCost.toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-xl border border-borderWarm bg-surface p-3.5">
          <p className="text-inkMuted uppercase font-semibold">Est. Profit</p>
          <p className={`mt-1 text-lg font-bold tabular-nums ${summary.estimatedProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            ₹{summary.estimatedProfit.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Customer Payments & GST Invoices (Synced with Accounts & GST) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-borderWarm bg-surface p-4 shadow-card space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-sm font-bold text-ink flex items-center gap-1.5">
                <Receipt className="h-4 w-4 text-emerald-700" />
                Payments &amp; Receipts ({payments.length})
              </h3>
              <p className="text-[11px] text-inkMuted">
                Entries recorded here update Customer Due immediately &amp; appear in Accounts &amp; GST.
              </p>
            </div>
            {canBill && (
              <button
                type="button"
                onClick={openPayModal}
                className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-700 px-2.5 font-semibold text-white hover:bg-emerald-800"
              >
                <Plus className="h-3 w-3" /> Add Payment
              </button>
            )}
          </div>
          {payments.length === 0 ? (
            <p className="rounded-lg border border-dashed border-borderWarm bg-canvas px-3 py-4 text-center text-inkMuted">
              No payments recorded yet. Click Add Payment to log Advance or Balance.
            </p>
          ) : (
            <div className="divide-y divide-borderWarm">
              {payments.map((p) => (
                <div key={p._id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-bold text-navy">{p.receiptNumber}</span>
                      <span className="rounded bg-canvas px-1.5 py-0.5 border border-borderWarm uppercase text-[10px] font-semibold">
                        {p.milestoneLabel || 'Payment'}
                      </span>
                      <span className="uppercase text-[11px] text-inkMuted">
                        {p.method.replace('_', ' ')}
                        {p.referenceNumber ? ` (${p.referenceNumber})` : ''}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-inkMuted">
                      {new Date(p.paidAt).toLocaleDateString('en-IN')}
                      {p.notes ? ` · ${p.notes}` : ''}
                    </p>
                  </div>
                  <span className={`font-bold tabular-nums text-sm ${p.direction === 'refund' ? 'text-rose-700' : 'text-emerald-700'}`}>
                    {p.direction === 'refund' ? '-' : '+'}₹{p.amount.toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-borderWarm bg-surface p-4 shadow-card space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-sm font-bold text-ink flex items-center gap-1.5">
                <FileText className="h-4 w-4 text-navy" />
                GST Tax Invoices ({invoices.length})
              </h3>
              <p className="text-[11px] text-inkMuted">
                Invoice status auto-updates as payments are recorded; synced with Accounts &amp; GST.
              </p>
            </div>
            {canBill && (
              <button
                type="button"
                onClick={openInvModal}
                className="inline-flex h-7 items-center gap-1 rounded-md bg-navy px-2.5 font-semibold text-white hover:bg-navy-hover"
              >
                <Plus className="h-3 w-3" /> Generate Invoice
              </button>
            )}
          </div>
          {invoices.length === 0 ? (
            <p className="rounded-lg border border-dashed border-borderWarm bg-canvas px-3 py-4 text-center text-inkMuted">
              No GST tax invoice generated yet for this booking.
            </p>
          ) : (
            <div className="divide-y divide-borderWarm">
              {invoices.map((inv) => (
                <div key={inv._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-bold text-navy">{inv.invoiceNumber}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          inv.status === 'paid'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : inv.status === 'partially_paid'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-canvas text-inkMuted border border-borderWarm'
                        }`}
                      >
                        {inv.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-inkMuted tabular-nums">
                      Taxable ₹{inv.taxableAmount.toLocaleString('en-IN')} + {inv.gstPercent}% GST (
                      {inv.igst > 0
                        ? `IGST ₹${inv.igst.toLocaleString('en-IN')}`
                        : `CGST ₹${inv.cgst.toLocaleString('en-IN')} + SGST ₹${inv.sgst.toLocaleString('en-IN')}`}
                      ) = <b className="text-ink">₹{inv.totalAmount.toLocaleString('en-IN')}</b>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleDownloadPdf(
                        `/tour/invoices/${inv._id}/pdf`,
                        `Invoice-${inv.invoiceNumber}.pdf`
                      )
                    }
                    className="inline-flex h-8 items-center gap-1 rounded border border-borderWarm px-2.5 font-semibold hover:bg-mutedSurface"
                  >
                    <FileDown className="h-3.5 w-3.5" /> PDF
                  </button>
                </div>
              ))}
            </div>
          )}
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-heading text-sm font-bold text-ink">
              Vendor Confirmations &amp; Vouchers ({vouchers.length})
            </h3>
            <p className="text-[11px] text-inkMuted">
              Manage Hotel, Cab/Bus pickup points, Driver contacts, and send 1-click WhatsApp dispatch details.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/tour/master?tab=schedule"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-borderWarm bg-surface px-2.5 text-xs font-semibold text-ink hover:bg-mutedSurface"
            >
              <CalendarClock className="h-3.5 w-3.5" /> Cab &amp; Driver Schedule
            </Link>
            {canOperate && (
              <button
                type="button"
                onClick={() => openNewVoucherModal('cab')}
                className="inline-flex h-7 items-center gap-1 rounded-md bg-navy px-2.5 text-xs font-semibold text-white hover:bg-navy-hover"
              >
                <Plus className="h-3 w-3" /> Add Hotel / Cab Voucher
              </button>
            )}
          </div>
        </div>
        {vouchers.length === 0 ? (
          <p className="text-xs text-inkMuted">No vouchers issued yet for hotel, cab, or guide.</p>
        ) : (
          <div className="divide-y divide-borderWarm text-xs">
            {vouchers.map((v) => (
              <div key={v._id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono font-bold text-navy">{v.voucherNumber}</span>
                    <span className="rounded bg-canvas px-1.5 py-0.5 uppercase border border-borderWarm font-semibold text-[10px]">
                      {v.serviceType}
                    </span>
                    <span className="font-semibold text-ink">{v.serviceTitle}</span>
                    <span className="rounded-full border border-borderWarm bg-canvas px-2 py-0.5 text-[10px] uppercase font-semibold">
                      {v.vendorStatus}
                    </span>
                  </div>
                  <div className="text-inkMuted">
                    Supplier: <b>{v.vendorId?.name || 'Direct'}</b>
                    {v.serviceDateFrom ? ` · ${new Date(v.serviceDateFrom).toLocaleDateString('en-IN')}` : ''}
                    {v.agreedVendorCost > 0 ? ` · Cost: ₹${v.agreedVendorCost.toLocaleString('en-IN')}` : ''}
                    {v.confirmationRef ? ` · Ref: ${v.confirmationRef}` : ''}
                  </div>
                  {(v.driverName || v.driverPhone || v.vehicleNumber) && (
                    <div className="text-ink">
                      <b>Driver:</b> {v.driverName || 'TBA'}
                      {v.driverPhone ? ` (${v.driverPhone})` : ''}
                      {v.vehicleNumber ? ` · Vehicle: ${v.vehicleNumber}` : ''}
                    </div>
                  )}
                  {v.pickupPoint && (
                    <div className="inline-flex items-center gap-1 text-navy font-medium">
                      <MapPin className="h-3 w-3 shrink-0" /> Pickup / Reporting: {v.pickupPoint}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <a
                    href={buildVoucherClientWhatsAppUrl({ booking, voucher: v })}
                    target="_blank"
                    rel="noreferrer"
                    title="Send pickup & driver/hotel details to Client on WhatsApp"
                    className="inline-flex h-8 items-center gap-1 rounded bg-emerald-700 px-2.5 font-semibold text-white hover:bg-emerald-800"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Client
                  </a>
                  {v.driverPhone && (
                    <a
                      href={buildVoucherDriverWhatsAppUrl({ booking, voucher: v })}
                      target="_blank"
                      rel="noreferrer"
                      title="Send client pickup details to Driver on WhatsApp"
                      className="inline-flex h-8 items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2.5 font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Driver
                    </a>
                  )}
                  {canOperate && (
                    <button
                      type="button"
                      onClick={() => openEditVoucherModal(v)}
                      className="inline-flex h-8 items-center gap-1 rounded border border-borderWarm px-2.5 font-semibold hover:bg-mutedSurface"
                    >
                      <Pencil className="h-3 w-3" /> Edit / Driver
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      void handleDownloadPdf(
                        `/tour/vouchers/${v._id}/pdf`,
                        `Voucher-${v.voucherNumber}.pdf`
                      )
                    }
                    className="inline-flex h-8 items-center gap-1 rounded border border-borderWarm px-2.5 font-semibold hover:bg-mutedSurface"
                  >
                    <FileDown className="h-3.5 w-3.5" /> Voucher PDF
                  </button>
                </div>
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

      {/* Issue / Edit Voucher Modal */}
      <Modal
        open={voucherModal}
        onClose={() => {
          setVoucherModal(false);
          setEditingVoucherId(null);
        }}
        title={editingVoucherId ? 'Update Voucher & Dispatch Details' : 'Issue Supplier Voucher'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveVoucher} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="font-semibold uppercase text-inkMuted">Service Type</label>
              <select
                value={vForm.serviceType}
                onChange={(e) => {
                  const nextType = e.target.value as TourVoucher['serviceType'];
                  const allowedByType: Record<TourVoucher['serviceType'], TourVendor['category'][]> = {
                    hotel: ['hotel', 'dmc', 'other'],
                    cab: ['transport', 'dmc', 'other'],
                    guide: ['guide', 'other'],
                    activity: ['activity_operator', 'dmc', 'other'],
                    other: ['hotel', 'transport', 'guide', 'dmc', 'activity_operator', 'other'],
                  };
                  const currentVendor = vendors.find((v) => v._id === vForm.vendorId);
                  const keepVendor =
                    currentVendor && allowedByType[nextType].includes(currentVendor.category);
                  setVForm({
                    ...vForm,
                    serviceType: nextType,
                    vendorId: keepVendor ? vForm.vendorId : '',
                  });
                  setAllowMultipleFromVendor(false);
                }}
                className="mt-1 h-9 w-full rounded border border-borderWarm px-2 text-sm"
              >
                <option value="hotel">Hotel</option>
                <option value="cab">Cab / Bus / Driver</option>
                <option value="guide">Guide</option>
                <option value="activity">Activity</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="font-semibold uppercase text-inkMuted">Supplier (Vendor)</label>
                <button
                  type="button"
                  onClick={() => {
                    setQuickVendorForm((q) => ({
                      ...q,
                      category: vForm.serviceType === 'cab' ? 'transport' : vForm.serviceType === 'hotel' ? 'hotel' : 'other',
                    }));
                    setShowQuickVendor((s) => !s);
                  }}
                  className="text-[11px] font-semibold text-navy underline"
                >
                  {showQuickVendor ? 'Close' : '+ New Supplier'}
                </button>
              </div>
              <select
                value={vForm.vendorId}
                onChange={(e) => {
                  setVForm({ ...vForm, vendorId: e.target.value });
                  setAllowMultipleFromVendor(false);
                }}
                className="mt-1 h-9 w-full rounded border border-borderWarm px-2 text-sm"
              >
                <option value="">Direct / Select Supplier</option>
                {vendors
                  .filter((v) => {
                    if (v._id === vForm.vendorId) return true;
                    const allowed: Record<TourVoucher['serviceType'], TourVendor['category'][]> = {
                      hotel: ['hotel', 'dmc', 'other'],
                      cab: ['transport', 'dmc', 'other'],
                      guide: ['guide', 'other'],
                      activity: ['activity_operator', 'dmc', 'other'],
                      other: ['hotel', 'transport', 'guide', 'dmc', 'activity_operator', 'other'],
                    };
                    return allowed[vForm.serviceType].includes(v.category);
                  })
                  .map((v) => {
                    const sched = (vendorSchedule?.vendors || []).find((s) => s.vendor._id === v._id);
                    const overlaps = (sched?.overlappingAssignments || []).filter(
                      (a) => a.voucherId !== editingVoucherId
                    );
                    const statusLabel =
                      v.category === 'hotel' || v.category === 'dmc'
                        ? ''
                        : overlaps.length > 0
                          ? `BOOKED (${overlaps[0].clientName} · ${overlaps[0].startDate.slice(5)})`
                          : sched
                            ? 'FREE'
                            : '';
                    return (
                      <option key={v._id} value={v._id}>
                        {v.name} ({v.category}){statusLabel ? ` — ${statusLabel}` : ''}
                      </option>
                    );
                  })}
              </select>
            </div>
            <div>
              <label className="font-semibold uppercase text-inkMuted">Vendor Status</label>
              <select
                value={vForm.vendorStatus}
                onChange={(e) => setVForm({ ...vForm, vendorStatus: e.target.value as TourVoucher['vendorStatus'] })}
                className="mt-1 h-9 w-full rounded border border-borderWarm px-2 text-sm"
              >
                <option value="requested">Requested</option>
                <option value="confirmed">Confirmed</option>
                <option value="reconfirmed">Reconfirmed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          {showQuickVendor && (
            <div className="rounded-lg border border-borderWarm bg-canvas p-3 space-y-2">
              <p className="font-semibold text-navy">Quick Add Supplier (Saves to Packages &amp; Master → Suppliers)</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  placeholder="Supplier Name (e.g. Himalayan Cabs)"
                  value={quickVendorForm.name}
                  onChange={(e) => setQuickVendorForm({ ...quickVendorForm, name: e.target.value })}
                  className="h-8 rounded border border-borderWarm bg-surface px-2.5 text-xs"
                />
                <select
                  value={quickVendorForm.category}
                  onChange={(e) => setQuickVendorForm({ ...quickVendorForm, category: e.target.value as TourVendor['category'] })}
                  className="h-8 rounded border border-borderWarm bg-surface px-2 text-xs"
                >
                  <option value="transport">Transport / Cab / Bus</option>
                  <option value="hotel">Hotel</option>
                  <option value="guide">Guide</option>
                  <option value="dmc">DMC</option>
                  <option value="activity_operator">Activity Operator</option>
                  <option value="other">Other</option>
                </select>
                <input
                  placeholder="Phone / Mobile"
                  value={quickVendorForm.phone}
                  onChange={(e) => setQuickVendorForm({ ...quickVendorForm, phone: e.target.value })}
                  className="h-8 rounded border border-borderWarm bg-surface px-2.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  placeholder="Contact Person"
                  value={quickVendorForm.contactPerson}
                  onChange={(e) => setQuickVendorForm({ ...quickVendorForm, contactPerson: e.target.value })}
                  className="h-8 rounded border border-borderWarm bg-surface px-2.5 text-xs"
                />
                <input
                  placeholder="City (e.g. Dehradun)"
                  value={quickVendorForm.city}
                  onChange={(e) => setQuickVendorForm({ ...quickVendorForm, city: e.target.value })}
                  className="h-8 rounded border border-borderWarm bg-surface px-2.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveQuickVendor()}
                  className="h-8 rounded bg-navy px-3 font-semibold text-white hover:bg-navy-hover"
                >
                  Save &amp; Select Supplier
                </button>
              </div>
            </div>
          )}

          <input
            required
            placeholder="Service Title (e.g. Innova Crysta / Volvo Bus / 3N Stay at Snow Crest)"
            value={vForm.serviceTitle}
            onChange={(e) => setVForm({ ...vForm, serviceTitle: e.target.value })}
            className="h-9 w-full rounded border border-borderWarm px-3 text-sm"
          />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-semibold uppercase text-inkMuted">Service Start Date</label>
              <input
                type="date"
                value={vForm.serviceDateFrom}
                onChange={(e) => setVForm({ ...vForm, serviceDateFrom: e.target.value })}
                className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-inkMuted">Service End Date</label>
              <input
                type="date"
                value={vForm.serviceDateTo}
                onChange={(e) => setVForm({ ...vForm, serviceDateTo: e.target.value })}
                className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
              />
            </div>
          </div>

          {vForm.serviceType === 'hotel' ? (
            <>
              <div className="grid grid-cols-3 gap-2">
                <input placeholder="Hotel Name" value={vForm.hotelName} onChange={(e) => setVForm({ ...vForm, hotelName: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm" />
                <input placeholder="Room Type" value={vForm.roomCategory} onChange={(e) => setVForm({ ...vForm, roomCategory: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm" />
                <input placeholder="Meal Plan" value={vForm.mealPlan} onChange={(e) => setVForm({ ...vForm, mealPlan: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm" />
              </div>
              <input
                placeholder="Hotel Address / Check-in Point"
                value={vForm.pickupPoint}
                onChange={(e) => setVForm({ ...vForm, pickupPoint: e.target.value })}
                className="h-9 w-full rounded border border-borderWarm px-3 text-sm"
              />
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input placeholder="Driver / Guide Name" value={vForm.driverName} onChange={(e) => setVForm({ ...vForm, driverName: e.target.value })} className="h-9 rounded border border-borderWarm px-2.5 text-sm" />
                <input placeholder="Driver Mobile (e.g. 9810...)" value={vForm.driverPhone} onChange={(e) => setVForm({ ...vForm, driverPhone: e.target.value })} className="h-9 rounded border border-borderWarm px-2.5 text-sm" />
                <input placeholder="Vehicle / Bus No. (e.g. UK07TA1234)" value={vForm.vehicleNumber} onChange={(e) => setVForm({ ...vForm, vehicleNumber: e.target.value })} className="h-9 rounded border border-borderWarm px-2.5 text-sm" />
              </div>
              <div>
                <label className="font-semibold uppercase text-inkMuted">Pickup / Reporting Point &amp; Time</label>
                <input
                  placeholder="e.g. Dehradun Railway Station Gate 1 at 07:30 AM / ISBT Platform 4 at 09:00 PM"
                  value={vForm.pickupPoint}
                  onChange={(e) => setVForm({ ...vForm, pickupPoint: e.target.value })}
                  className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
                />
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-semibold uppercase text-inkMuted">Confirmation Ref #</label>
              <input placeholder="Confirmation Ref #" value={vForm.confirmationRef} onChange={(e) => setVForm({ ...vForm, confirmationRef: e.target.value })} className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm" />
            </div>
            <div>
              <label className="font-semibold uppercase text-inkMuted">Agreed Vendor Cost (₹)</label>
              <input type="number" min={0} placeholder="Agreed Vendor Cost (₹)" value={vForm.agreedVendorCost} onChange={(e) => setVForm({ ...vForm, agreedVendorCost: Number(e.target.value) })} className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm" />
            </div>
          </div>

          <div>
            <label className="font-semibold uppercase text-inkMuted">Special Instructions (for Client &amp; Driver)</label>
            <input
              placeholder="e.g. Reach 15 mins early. Driver will call 30 mins prior."
              value={vForm.specialInstructions}
              onChange={(e) => setVForm({ ...vForm, specialInstructions: e.target.value })}
              className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
            />
          </div>

          {(hardVehicleConflict || hardDriverConflict || hardGuideConflict || selectedVendorOverlaps.length > 0) &&
            vForm.vendorStatus !== 'cancelled' && (
              <div
                className={`rounded-lg border p-3 space-y-1.5 text-xs ${
                  hardVehicleConflict || hardDriverConflict || hardGuideConflict
                    ? 'border-rose-300 bg-rose-50 text-rose-900'
                    : vForm.serviceType === 'hotel'
                      ? 'border-sky-200 bg-sky-50 text-sky-900'
                      : 'border-amber-300 bg-amber-50 text-amber-900'
                }`}
              >
                <p className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {hardVehicleConflict
                    ? `Vehicle Override Blocked: ${vForm.vehicleNumber} is already assigned to ${hardVehicleConflict.clientName} (${hardVehicleConflict.bookingNumber}) at ${hardVehicleConflict.location} (${hardVehicleConflict.startDate} to ${hardVehicleConflict.endDate})`
                    : hardDriverConflict
                      ? `Driver Override Blocked: ${vForm.driverPhone} is already assigned to ${hardDriverConflict.clientName} (${hardDriverConflict.bookingNumber}) at ${hardDriverConflict.location} (${hardDriverConflict.startDate} to ${hardDriverConflict.endDate})`
                      : hardGuideConflict
                        ? `Guide Override Blocked: Already assigned to ${hardGuideConflict.clientName} (${hardGuideConflict.bookingNumber}) on ${hardGuideConflict.startDate} to ${hardGuideConflict.endDate}`
                        : vForm.serviceType === 'hotel'
                          ? `Note: ${selectedVendorOverlaps.length} existing booking(s) at this hotel during selected dates (allowed for multi-room hotels).`
                          : `Supplier Already Booked: Assigned to ${selectedVendorOverlaps[0].clientName} (${selectedVendorOverlaps[0].bookingNumber}) at ${selectedVendorOverlaps[0].location} (${selectedVendorOverlaps[0].startDate} to ${selectedVendorOverlaps[0].endDate}). Next free: ${selectedVendorEntry?.nextFreeDate || '-'}.`}
                </p>
                {requiresSeparateTeamConfirm && (
                  <label className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowMultipleFromVendor}
                      onChange={(e) => setAllowMultipleFromVendor(e.target.checked)}
                    />
                    Confirm this supplier is providing a separate vehicle / driver (no overlap)
                  </label>
                )}
              </div>
            )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setVoucherModal(false);
                setEditingVoucherId(null);
              }}
              className="h-9 rounded-lg border border-borderWarm px-4 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={hasBlockingConflict}
              className="h-9 rounded-lg bg-navy px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              {editingVoucherId ? 'Save Dispatch Details' : 'Create Voucher'}
            </button>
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
      {/* Record Payment Modal */}
      <Modal open={payModal} onClose={() => setPayModal(false)} title="Record Customer Payment (UPI / Cash / Bank)">
        <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borderWarm bg-canvas px-3 py-2">
            <div>
              <p className="font-semibold text-ink">{booking.bookingNumber} · {booking.customerId?.name}</p>
              <p className="text-[11px] text-inkMuted">
                Current Due: <b className={summary.customerDue > 0 ? 'text-rose-700' : 'text-emerald-700'}>₹{summary.customerDue.toLocaleString('en-IN')}</b>
              </p>
            </div>
            {summary.customerDue > 0 && (
              <button
                type="button"
                onClick={() => setPayForm((f) => ({ ...f, direction: 'received', amount: summary.customerDue }))}
                className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                Fill Full Due (₹{summary.customerDue.toLocaleString('en-IN')})
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-semibold uppercase text-inkMuted">Payment Type</label>
              <select
                value={payForm.direction}
                onChange={(e) => setPayForm({ ...payForm, direction: e.target.value as 'received' | 'refund' })}
                className="mt-1 h-9 w-full rounded border border-borderWarm px-2 text-sm"
              >
                <option value="received">Payment Received</option>
                <option value="refund">Refund to Customer</option>
              </select>
            </div>
            <div>
              <label className="font-semibold uppercase text-inkMuted">Milestone</label>
              <select
                value={payForm.milestoneLabel}
                onChange={(e) => setPayForm({ ...payForm, milestoneLabel: e.target.value })}
                className="mt-1 h-9 w-full rounded border border-borderWarm px-2 text-sm"
              >
                <option value="Advance">Advance</option>
                <option value="Balance">Balance</option>
                <option value="Installment">Installment</option>
                <option value="Full Payment">Full Payment</option>
                <option value="Refund">Refund</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-semibold uppercase text-inkMuted">Amount (₹) *</label>
              <input
                type="number"
                min={1}
                required
                placeholder="Amount (₹)"
                value={payForm.amount || ''}
                onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })}
                className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-inkMuted">Method</label>
              <select
                value={payForm.method}
                onChange={(e) =>
                  setPayForm({
                    ...payForm,
                    method: e.target.value as 'upi' | 'cash' | 'bank_transfer' | 'card' | 'cheque',
                  })
                }
                className="mt-1 h-9 w-full rounded border border-borderWarm px-2 text-sm"
              >
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="card">Card</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-semibold uppercase text-inkMuted">UTR / Reference #</label>
            <input
              placeholder="UPI UTR / Transaction ID / Cash Ref"
              value={payForm.referenceNumber}
              onChange={(e) => setPayForm({ ...payForm, referenceNumber: e.target.value })}
              className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
            />
          </div>

          <div>
            <label className="font-semibold uppercase text-inkMuted">Notes (optional)</label>
            <input
              placeholder="Any remark (e.g. Received via GPay)"
              value={payForm.notes}
              onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
              className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayModal(false)} className="h-9 rounded-lg border border-borderWarm px-4 text-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingPay}
              className="h-9 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              {submittingPay ? 'Saving...' : 'Save Receipt'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Generate GST Tax Invoice Modal */}
      <Modal open={invModal} onClose={() => setInvModal(false)} title="Generate GST Tax Invoice">
        <form onSubmit={handleCreateInvoice} className="space-y-3 text-xs">
          <div className="rounded-lg border border-borderWarm bg-canvas px-3 py-2.5 space-y-1">
            <p className="font-semibold text-ink">{booking.bookingNumber} · {booking.customerId?.name}</p>
            <div className="flex flex-wrap gap-3 text-[11px] text-inkMuted tabular-nums">
              <span>Taxable: <b className="text-ink">₹{previewInvoiceTaxable.toLocaleString('en-IN')}</b></span>
              <span>GST ({invForm.gstPercent || 0}%): <b className="text-ink">₹{previewInvoiceGstAmount.toLocaleString('en-IN')}</b></span>
              <span>Invoice Total: <b className="text-navy">₹{previewInvoiceTotal.toLocaleString('en-IN')}</b></span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-semibold uppercase text-inkMuted">GST %</label>
              <input
                type="number"
                min={0}
                max={28}
                step={0.5}
                value={invForm.gstPercent}
                onChange={(e) => setInvForm({ ...invForm, gstPercent: Number(e.target.value) })}
                className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-inkMuted">Place of Supply State</label>
              <input
                placeholder="e.g. Delhi / Maharashtra"
                value={invForm.placeOfSupplyState}
                onChange={(e) => setInvForm({ ...invForm, placeOfSupplyState: e.target.value })}
                className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold uppercase text-inkMuted">Customer GSTIN (optional)</label>
            <input
              placeholder="e.g. 07AABCU9603R1ZM"
              value={invForm.customerGstin}
              onChange={(e) => setInvForm({ ...invForm, customerGstin: e.target.value })}
              className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
            />
          </div>

          <div>
            <label className="font-semibold uppercase text-inkMuted">Notes (optional)</label>
            <input
              placeholder="Invoice note"
              value={invForm.notes}
              onChange={(e) => setInvForm({ ...invForm, notes: e.target.value })}
              className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setInvModal(false)} className="h-9 rounded-lg border border-borderWarm px-4 text-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingInv}
              className="h-9 rounded-lg bg-navy px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              {submittingInv ? 'Generating...' : 'Generate Invoice'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
