'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch, ApiClientError, downloadAuthenticatedPdf } from '@/lib/api';
import {
  TourBooking,
  TourInvoice,
  TourPayment,
  TourReportSummary,
  TourVendorPayable,
} from '@/lib/tourTypes';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { Plus, FileDown } from 'lucide-react';

type Tab = 'payments' | 'invoices' | 'payables' | 'reports';

export default function TourAccountsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<Tab>('payments');
  const [bookings, setBookings] = useState<TourBooking[]>([]);
  const [payments, setPayments] = useState<TourPayment[]>([]);
  const [invoices, setInvoices] = useState<TourInvoice[]>([]);
  const [payables, setPayables] = useState<TourVendorPayable[]>([]);
  const [summary, setSummary] = useState<TourReportSummary | null>(null);

  const [payModal, setPayModal] = useState(false);
  const [invModal, setInvModal] = useState(false);
  const [payoutTarget, setPayoutTarget] = useState<TourVendorPayable | null>(null);

  const [payForm, setPayForm] = useState({ bookingId: '', amount: 0, method: 'upi', direction: 'received', milestoneLabel: 'Advance', referenceNumber: '' });
  const [invForm, setInvForm] = useState({ bookingId: '', customerGstin: '', placeOfSupplyState: 'Delhi' });
  const [payoutForm, setPayoutForm] = useState({ amount: 0, method: 'bank_transfer', referenceNumber: '' });

  const canWrite = ['manager', 'accounts', 'sales_agent'].includes(user?.role || '');

  const loadAll = useCallback(async () => {
    try {
      const [bRes, pRes, iRes, vRes, rRes] = await Promise.all([
        apiFetch<TourBooking[]>('/tour/bookings'),
        apiFetch<TourPayment[]>('/tour/payments'),
        apiFetch<TourInvoice[]>('/tour/invoices'),
        apiFetch<TourVendorPayable[]>('/tour/payables'),
        apiFetch<TourReportSummary>('/tour/reports/summary'),
      ]);
      setBookings(bRes);
      setPayments(pRes);
      setInvoices(iRes);
      setPayables(vRes);
      setSummary(rRes);
    } catch {
      showToast({ type: 'error', title: 'Failed to load Tour accounting' });
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/tour/payments', { method: 'POST', body: JSON.stringify(payForm) });
      showToast({ type: 'success', title: 'Payment recorded & receipt issued' });
      setPayModal(false);
      loadAll();
    } catch (err) {
      showToast({ type: 'error', title: 'Payment failed', description: err instanceof ApiClientError ? err.message : undefined });
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/tour/invoices', { method: 'POST', body: JSON.stringify(invForm) });
      showToast({ type: 'success', title: 'GST Tax Invoice generated' });
      setInvModal(false);
      loadAll();
    } catch (err) {
      showToast({ type: 'error', title: 'Invoice failed', description: err instanceof ApiClientError ? err.message : undefined });
    }
  };

  const handlePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutTarget) return;
    try {
      await apiFetch(`/tour/payables/${payoutTarget._id}/payout`, {
        method: 'POST',
        body: JSON.stringify(payoutForm),
      });
      showToast({ type: 'success', title: 'Vendor payout recorded' });
      setPayoutTarget(null);
      loadAll();
    } catch (err) {
      showToast({ type: 'error', title: 'Payout failed', description: err instanceof ApiClientError ? err.message : undefined });
    }
  };

  const handleDownloadInvoicePdf = async (inv: TourInvoice) => {
    try {
      await downloadAuthenticatedPdf(`/tour/invoices/${inv._id}/pdf`, `Invoice-${inv.invoiceNumber}.pdf`);
    } catch (err) {
      showToast({ type: 'error', title: 'PDF download failed', description: err instanceof ApiClientError ? err.message : undefined });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {([
            ['payments', 'Payments & Receipts'],
            ['invoices', 'GST Invoices'],
            ['payables', 'Vendor Payables'],
            ['reports', 'P&L & Sales Reports'],
          ] as Array<[Tab, string]>).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`h-9 rounded-lg px-3.5 text-xs font-semibold ${
                tab === k ? 'bg-navy text-white' : 'border border-borderWarm bg-surface text-inkMuted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {canWrite && (
          <div className="flex gap-2">
            <button type="button" onClick={() => setPayModal(true)} className="inline-flex h-9 items-center gap-1 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white">
              <Plus className="h-3.5 w-3.5" /> Record Payment
            </button>
            <button type="button" onClick={() => setInvModal(true)} className="inline-flex h-9 items-center gap-1 rounded-lg bg-navy px-3 text-xs font-semibold text-white">
              <Plus className="h-3.5 w-3.5" /> Generate GST Invoice
            </button>
          </div>
        )}
      </div>

      {tab === 'payments' && (
        <div className="overflow-x-auto rounded-xl border border-borderWarm bg-surface">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-borderWarm bg-canvas text-[11px] font-semibold uppercase text-inkMuted">
              <tr><th className="px-4 py-3">Receipt #</th><th className="px-4 py-3">Booking</th><th className="px-4 py-3">Method &amp; Ref</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Date</th></tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {payments.map((p) => (
                <tr key={p._id}>
                  <td className="px-4 py-3 font-mono font-bold text-navy">{p.receiptNumber}</td>
                  <td className="px-4 py-3">{typeof p.bookingId === 'object' ? p.bookingId.bookingNumber : ''} · {p.milestoneLabel}</td>
                  <td className="px-4 py-3 uppercase">{p.method} {p.referenceNumber ? `(${p.referenceNumber})` : ''}</td>
                  <td className={`px-4 py-3 font-bold tabular-nums ${p.direction === 'refund' ? 'text-rose-700' : 'text-emerald-700'}`}>
                    {p.direction === 'refund' ? '-' : '+'}₹{p.amount.toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3 text-inkMuted">{new Date(p.paidAt).toLocaleDateString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'invoices' && (
        <div className="overflow-x-auto rounded-xl border border-borderWarm bg-surface">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-borderWarm bg-canvas text-[11px] font-semibold uppercase text-inkMuted">
              <tr><th className="px-4 py-3">Invoice #</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Taxable + GST</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">PDF</th></tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {invoices.map((inv) => (
                <tr key={inv._id}>
                  <td className="px-4 py-3 font-mono font-bold text-navy">{inv.invoiceNumber}</td>
                  <td className="px-4 py-3">{inv.customerName}</td>
                  <td className="px-4 py-3 tabular-nums">₹{inv.taxableAmount.toLocaleString('en-IN')} ({inv.gstPercent}% GST)</td>
                  <td className="px-4 py-3 font-bold tabular-nums">₹{inv.totalAmount.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 uppercase text-xs font-semibold">{inv.status}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void handleDownloadInvoicePdf(inv)}
                      className="inline-flex items-center gap-1 rounded border border-borderWarm px-2.5 py-1 text-xs font-semibold hover:bg-mutedSurface"
                    >
                      <FileDown className="h-3.5 w-3.5" /> PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'payables' && (
        <div className="overflow-x-auto rounded-xl border border-borderWarm bg-surface">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-borderWarm bg-canvas text-[11px] font-semibold uppercase text-inkMuted">
              <tr><th className="px-4 py-3">Supplier</th><th className="px-4 py-3">Service</th><th className="px-4 py-3">Agreed</th><th className="px-4 py-3">Paid</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {payables.map((v) => (
                <tr key={v._id}>
                  <td className="px-4 py-3 font-semibold">{v.vendorId?.name}</td>
                  <td className="px-4 py-3">{v.description}</td>
                  <td className="px-4 py-3 font-bold tabular-nums">₹{v.agreedAmount.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-emerald-700 tabular-nums">₹{v.paidAmount.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 uppercase text-xs font-semibold">{v.status}</td>
                  <td className="px-4 py-3 text-right">
                    {canWrite && v.status !== 'paid' && (
                      <button
                        type="button"
                        onClick={() => {
                          setPayoutTarget(v);
                          setPayoutForm({ amount: Math.max(0, v.agreedAmount - v.paidAmount), method: 'bank_transfer', referenceNumber: '' });
                        }}
                        className="rounded bg-navy px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        Pay Supplier
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reports' && summary && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-borderWarm bg-surface p-4 space-y-2 text-xs">
            <h3 className="font-heading text-sm font-bold">Agent-Wise Sales &amp; Margin</h3>
            {summary.agentWiseSales.map((a) => (
              <div key={a.agentName} className="flex justify-between border-b border-borderWarm py-2">
                <span><b>{a.agentName}</b> ({a.bookingsCount} bookings)</span>
                <span className="tabular-nums">Sale ₹{a.salesTotal.toLocaleString('en-IN')} · Margin ₹{a.profitTotal.toLocaleString('en-IN')}</span>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-borderWarm bg-surface p-4 space-y-2 text-xs">
            <h3 className="font-heading text-sm font-bold">Destination-Wise Sales</h3>
            {summary.destinationWiseSales.map((d) => (
              <div key={d.destination} className="flex justify-between border-b border-borderWarm py-2">
                <span><b>{d.destination}</b> ({d.bookingsCount} bookings)</span>
                <span className="font-bold tabular-nums">₹{d.salesTotal.toLocaleString('en-IN')}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal open={payModal} onClose={() => setPayModal(false)} title="Record Customer Payment (UPI / Cash / Bank)">
        <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
          <select
            required
            value={payForm.bookingId}
            onChange={(e) => {
              const b = bookings.find((x) => x._id === e.target.value);
              setPayForm({
                ...payForm,
                bookingId: e.target.value,
                amount: b && (b.balanceDue || 0) > 0 ? b.balanceDue || 0 : payForm.amount,
              });
            }}
            className="h-9 w-full rounded border border-borderWarm px-2 text-sm"
          >
            <option value="">Select Tour Booking *</option>
            {bookings.map((b) => (
              <option key={b._id} value={b._id}>
                {b.bookingNumber} · {b.title} (Due ₹{(b.balanceDue ?? 0).toLocaleString('en-IN')})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-3 gap-2">
            <select
              value={payForm.milestoneLabel}
              onChange={(e) => setPayForm({ ...payForm, milestoneLabel: e.target.value })}
              className="h-9 rounded border border-borderWarm px-2 text-sm"
            >
              <option value="Advance">Advance</option>
              <option value="Balance">Balance</option>
              <option value="Installment">Installment</option>
              <option value="Full Payment">Full Payment</option>
            </select>
            <input type="number" min={1} required placeholder="Amount (₹)" value={payForm.amount || ''} onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
            <select value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm">
              <option value="upi">UPI</option><option value="cash">Cash</option><option value="bank_transfer">Bank Transfer</option><option value="card">Card</option><option value="cheque">Cheque</option>
            </select>
          </div>
          <input placeholder="UTR / Reference #" value={payForm.referenceNumber} onChange={(e) => setPayForm({ ...payForm, referenceNumber: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayModal(false)} className="h-9 rounded-lg border border-borderWarm px-4 text-sm">Cancel</button>
            <button type="submit" className="h-9 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white">Save Receipt</button>
          </div>
        </form>
      </Modal>

      <Modal open={invModal} onClose={() => setInvModal(false)} title="Generate GST Tax Invoice">
        <form onSubmit={handleCreateInvoice} className="space-y-3 text-xs">
          <select required value={invForm.bookingId} onChange={(e) => setInvForm({ ...invForm, bookingId: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-2 text-sm">
            <option value="">Select Tour Booking *</option>
            {bookings.map((b) => <option key={b._id} value={b._id}>{b.bookingNumber} · {b.title}</option>)}
          </select>
          <input placeholder="Customer GSTIN (optional)" value={invForm.customerGstin} onChange={(e) => setInvForm({ ...invForm, customerGstin: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          <input placeholder="Place of Supply State (e.g. Delhi / Maharashtra)" value={invForm.placeOfSupplyState} onChange={(e) => setInvForm({ ...invForm, placeOfSupplyState: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setInvModal(false)} className="h-9 rounded-lg border border-borderWarm px-4 text-sm">Cancel</button>
            <button type="submit" className="h-9 rounded-lg bg-navy px-4 text-sm font-semibold text-white">Generate Invoice</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(payoutTarget)} onClose={() => setPayoutTarget(null)} title="Record Supplier Payout">
        <form onSubmit={handlePayout} className="space-y-3 text-xs">
          <p className="text-inkMuted">{payoutTarget?.description}</p>
          <input type="number" min={1} required value={payoutForm.amount} onChange={(e) => setPayoutForm({ ...payoutForm, amount: Number(e.target.value) })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          <input placeholder="Bank Ref / UTR" value={payoutForm.referenceNumber} onChange={(e) => setPayoutForm({ ...payoutForm, referenceNumber: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayoutTarget(null)} className="h-9 rounded-lg border border-borderWarm px-4 text-sm">Cancel</button>
            <button type="submit" className="h-9 rounded-lg bg-navy px-4 text-sm font-semibold text-white">Save Payout</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
