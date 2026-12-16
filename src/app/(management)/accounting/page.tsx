'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, WalletCards, ArrowDownLeft, ArrowUpRight, ReceiptText } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { AccountingSummary, Booking, Expense, Payment, ProfitReport, Stay } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton, EmptyState } from '@/components/ui/Feedback';

export default function AccountingPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [summary, setSummary] = useState<AccountingSummary>({ received: 0, refunds: 0, net: 0 });
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [activeStays, setActiveStays] = useState<Stay[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [directionFilter, setDirectionFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    bookingId: '', stayId: '', payerName: '', payerPhone: '', type: 'advance' as Payment['type'],
    direction: 'received' as 'received' | 'refund', amount: 0,
    paymentMethod: 'cash' as Payment['paymentMethod'], referenceNumber: '', notes: '',
  });

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [expenseTotal, setExpenseTotal] = useState(0);
  const [reportPeriod, setReportPeriod] = useState<'today' | 'month' | 'six_months' | 'year'>('month');
  const [profitReport, setProfitReport] = useState<ProfitReport | null>(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseSaving, setExpenseSaving] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    category: 'other' as Expense['category'], description: '', amount: 0,
    paymentMethod: 'cash' as Payment['paymentMethod'], referenceNumber: '', expenseDate: new Date().toISOString().slice(0, 10), vendorName: '', notes: '',
  });

  const canWrite = user?.role === 'manager' || user?.role === 'reception';

  const loadPayments = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (directionFilter) params.set('direction', directionFilter);
      if (methodFilter) params.set('method', methodFilter);
      const data = await apiFetch<{ payments: Payment[]; summary: AccountingSummary }>(`/accounting${params.size ? `?${params}` : ''}`);
      setPayments(data.payments);
      setSummary(data.summary);
    } catch (err) {
      showToast({ type: 'error', title: 'Failed to load accounting', description: err instanceof ApiClientError ? err.message : undefined });
    } finally {
      setLoading(false);
    }
  }, [search, directionFilter, methodFilter, showToast]);

  useEffect(() => { loadPayments(); }, [loadPayments]);
  useEffect(() => {
    apiFetch<Booking[]>('/bookings').then(setBookings).catch(() => {});
    apiFetch<Stay[]>('/stays/active').then(setActiveStays).catch(() => {});
  }, []);
  useEffect(() => {
    apiFetch<{ expenses: Expense[]; total: number }>('/accounting/expenses')
      .then((data) => { setExpenses(data.expenses); setExpenseTotal(data.total); })
      .catch(() => {});
  }, []);
  useEffect(() => {
    apiFetch<ProfitReport>(`/accounting/profit-report?period=${reportPeriod}`)
      .then(setProfitReport)
      .catch(() => {});
  }, [reportPeriod]);

  const openCreate = () => {
    setForm({ bookingId: '', stayId: '', payerName: '', payerPhone: '', type: 'advance', direction: 'received', amount: 0, paymentMethod: 'cash', referenceNumber: '', notes: '' });
    setModalOpen(true);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.bookingId && !form.stayId) {
      showToast({ type: 'error', title: 'Select a booking or active stay', description: 'Payments must be linked to the guest record.' });
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/accounting', {
        method: 'POST',
        body: JSON.stringify({ ...form, bookingId: form.bookingId || undefined, stayId: form.stayId || undefined }),
      });
      showToast({ type: 'success', title: 'Payment recorded', description: 'Receipt and booking balance updated.' });
      setModalOpen(false);
      await loadPayments();
    } catch (err) {
      showToast({ type: 'error', title: 'Payment recording failed', description: err instanceof ApiClientError ? err.message : 'Server error' });
    } finally {
      setSaving(false);
    }
  };

  const submitExpense = async (event: React.FormEvent) => {
    event.preventDefault();
    setExpenseSaving(true);
    try {
      await apiFetch('/accounting/expenses', {
        method: 'POST',
        body: JSON.stringify({
          ...expenseForm,
          expenseDate: new Date(`${expenseForm.expenseDate}T12:00:00.000Z`).toISOString(),
        }),
      });
      showToast({ type: 'success', title: 'Expense recorded' });
      setExpenseModalOpen(false);
      const data = await apiFetch<{ expenses: Expense[]; total: number }>('/accounting/expenses');
      setExpenses(data.expenses);
      setExpenseTotal(data.total);
      const report = await apiFetch<ProfitReport>(`/accounting/profit-report?period=${reportPeriod}`);
      setProfitReport(report);
    } catch (err) {
      showToast({ type: 'error', title: 'Expense recording failed', description: err instanceof ApiClientError ? err.message : 'Server error' });
    } finally {
      setExpenseSaving(false);
    }
  };

  const selectBooking = (bookingId: string) => {
    const booking = bookings.find((item) => item._id === bookingId);
    setForm({
      ...form,
      bookingId,
      stayId: '',
      payerName: booking?.guestName || form.payerName,
      payerPhone: booking?.guestPhone || form.payerPhone,
    });
  };

  const selectStay = (stayId: string) => {
    const stay = activeStays.find((item) => item._id === stayId);
    setForm({ ...form, stayId, bookingId: '', payerName: stay?.guestName || form.payerName, payerPhone: stay?.guestPhone || form.payerPhone });
  };

  return (
    <div className="space-y-5 bg-[var(--pms-bg)] -m-4 sm:-m-6 p-4 sm:p-6 min-h-[calc(100vh-4rem)]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-xl font-bold text-[var(--pms-text)]">Accounting</h1><p className="mt-1 text-xs text-[var(--pms-text-muted)]">Payment receipts, guest balances, expenses and period summaries</p></div>
        {canWrite && <button type="button" onClick={openCreate} className="flex h-10 items-center gap-2 rounded-lg bg-[var(--pms-navy)] px-4 text-sm font-semibold text-white"><Plus className="h-4 w-4" /> Record Payment</button>}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)] p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase text-[var(--pms-text-muted)]"><ArrowDownLeft className="h-4 w-4 text-emerald-600" /> Received</div><div className="mt-2 text-2xl font-bold text-emerald-700">₹{summary.received.toLocaleString('en-IN')}</div></div>
        <div className="rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)] p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase text-[var(--pms-text-muted)]"><ArrowUpRight className="h-4 w-4 text-red-600" /> Refunds</div><div className="mt-2 text-2xl font-bold text-red-700">₹{summary.refunds.toLocaleString('en-IN')}</div></div>
        <div className="rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)] p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase text-[var(--pms-text-muted)]"><WalletCards className="h-4 w-4 text-blue-600" /> Net Collection</div><div className="mt-2 text-2xl font-bold text-blue-700">₹{summary.net.toLocaleString('en-IN')}</div></div>
      </div>

      <div className="flex flex-wrap gap-2 rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)] p-3">
        <div className="relative min-w-[220px] flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--pms-text-muted)]" /><input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') loadPayments(); }} placeholder="Receipt, payer or reference" className="h-9 w-full rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] pl-9 pr-3 text-sm" /></div>
        <select value={directionFilter} onChange={(event) => setDirectionFilter(event.target.value)} className="h-9 rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 text-sm"><option value="">All transactions</option><option value="received">Received</option><option value="refund">Refund</option></select>
        <select value={methodFilter} onChange={(event) => setMethodFilter(event.target.value)} className="h-9 rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 text-sm"><option value="">All methods</option><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank Transfer</option><option value="online">Online</option><option value="other">Other</option></select>
      </div>

      {loading ? <TableSkeleton rows={7} /> : payments.length === 0 ? <EmptyState title="No payments found" description="Record the first advance or final payment." /> : (
        <div className="overflow-x-auto rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)]">
          <table className="w-full text-left text-sm"><thead className="border-b border-[var(--pms-border)] text-xs uppercase text-[var(--pms-text-muted)]"><tr><th className="px-4 py-3">Receipt</th><th className="px-4 py-3">Payer / Booking</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Method</th><th className="px-4 py-3">Date</th><th className="px-4 py-3 text-right">Amount</th></tr></thead>
            <tbody>{payments.map((payment) => {
              const bookingNumber = typeof payment.bookingId === 'object' && payment.bookingId ? payment.bookingId.bookingNumber : '';
              return <tr key={payment._id} className="border-b border-[var(--pms-border)] last:border-0"><td className="px-4 py-3"><div className="flex items-center gap-2 font-semibold"><ReceiptText className="h-4 w-4 text-[var(--pms-text-muted)]" />{payment.receiptNumber}</div></td><td className="px-4 py-3"><div className="font-medium">{payment.payerName}</div><div className="text-xs text-[var(--pms-text-muted)]">{bookingNumber || payment.payerPhone || 'No booking linked'}</div></td><td className="px-4 py-3"><span className="capitalize">{payment.type.replace('_', ' ')}</span></td><td className="px-4 py-3"><span className="capitalize">{payment.paymentMethod.replace('_', ' ')}</span>{payment.referenceNumber && <div className="text-xs text-[var(--pms-text-muted)]">{payment.referenceNumber}</div>}</td><td className="px-4 py-3 text-xs">{new Date(payment.paidAt).toLocaleString('en-IN')}</td><td className={`px-4 py-3 text-right font-bold ${payment.direction === 'refund' ? 'text-red-700' : 'text-emerald-700'}`}>{payment.direction === 'refund' ? '-' : '+'}₹{payment.amount.toLocaleString('en-IN')}</td></tr>;
            })}</tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Payment / Refund" subtitle="Create a payment ledger entry and optional booking link" maxWidth="max-w-2xl">
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2"><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Advance booking</label><select value={form.bookingId} onChange={(event) => selectBooking(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm"><option value="">Not linked to a booking</option>{bookings.filter((booking) => !['cancelled'].includes(booking.status)).map((booking) => <option key={booking._id} value={booking._id}>{booking.bookingNumber} — {booking.guestName}</option>)}</select></div><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Walk-in / active stay</label><select value={form.stayId} onChange={(event) => selectStay(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm"><option value="">Not linked to an active stay</option>{activeStays.map((stay) => <option key={stay._id} value={stay._id}>{typeof stay.roomId === 'object' && stay.roomId ? `Room ${stay.roomId.roomNumber}` : 'Room'} — {stay.guestName}</option>)}</select></div></div>
          <div className="grid gap-3 sm:grid-cols-2"><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Payer Name *</label><input required value={form.payerName} onChange={(event) => setForm({ ...form, payerName: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Payer Mobile</label><input value={form.payerPhone} onChange={(event) => setForm({ ...form, payerPhone: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div></div>
          <div className="grid gap-3 sm:grid-cols-3"><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Direction</label><select value={form.direction} onChange={(event) => setForm({ ...form, direction: event.target.value as 'received' | 'refund' })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm"><option value="received">Payment Received</option><option value="refund">Refund Issued</option></select></div><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Type</label><select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value as Payment['type'] })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm"><option value="advance">Advance</option><option value="room_charge">Room Charge</option><option value="additional_charge">Additional Charge</option><option value="final_settlement">Final Settlement</option><option value="refund">Refund</option><option value="other">Other</option></select></div><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Amount *</label><input type="number" required min={1} value={form.amount} onChange={(event) => setForm({ ...form, amount: Number(event.target.value) })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div></div>
          <div className="grid gap-3 sm:grid-cols-2"><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Payment Method</label><select value={form.paymentMethod} onChange={(event) => setForm({ ...form, paymentMethod: event.target.value as Payment['paymentMethod'] })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border] px-3 text-sm"><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank Transfer</option><option value="online">Online</option><option value="other">Other</option></select></div><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Reference / Transaction ID</label><input value={form.referenceNumber} onChange={(event) => setForm({ ...form, referenceNumber: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div></div>
          <div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Notes</label><textarea rows={2} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} className="mt-1 w-full rounded-lg border border-[var(--pms-border)] px-3 py-2 text-sm" /></div>
          <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-[var(--pms-border)] px-4 py-2 text-sm">Cancel</button><button type="submit" disabled={saving} className="rounded-lg bg-[var(--pms-navy)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving...' : 'Record Transaction'}</button></div>
        </form>
      </Modal>

      {/* Expenses and reports */}
      <div className="rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)] p-4">
        <h2 className="text-lg font-bold text-[var(--pms-text)]">Expenses and Reports</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-[var(--pms-text-muted)]">
              <ArrowDownLeft className="h-4 w-4 text-emerald-600" /> All-time Expenses
            </div>
            <div className="mt-2 text-2xl font-bold text-emerald-700">₹{expenseTotal.toLocaleString('en-IN')}</div>
          </div>
          <div className="rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-[var(--pms-text-muted)]">
              <ArrowUpRight className="h-4 w-4 text-red-600" /> Profit / Loss
            </div>
            <div className="mt-2 text-2xl font-bold text-red-700">
              {profitReport ? (profitReport.profit >= 0 ? '+' : '-') + '₹' + Math.abs(profitReport.profit).toLocaleString('en-IN') : 'N/A'}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)] p-3">
          <select value={reportPeriod} onChange={(event) => setReportPeriod(event.target.value as 'today' | 'month' | 'six_months' | 'year')} className="h-9 rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 text-sm">
            <option value="today">Today</option>
            <option value="month">This Month</option>
            <option value="six_months">Last 6 Months</option>
            <option value="year">This Year</option>
          </select>
          <button type="button" onClick={() => setExpenseModalOpen(true)} className="flex h-9 items-center gap-2 rounded-lg bg-[var(--pms-navy)] px-4 text-sm font-semibold text-white">
            <Plus className="h-4 w-4" /> Add Expense
          </button>
        </div>

        {/* Recorded expenses */}
        <div className="mt-3 overflow-x-auto rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--pms-border)] text-xs uppercase text-[var(--pms-text-muted)]">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Notes</th>
              </tr>
            </thead>
            <tbody>
              {expenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-3 text-center text-sm text-[var(--pms-text-muted)]">
                    No expenses recorded.
                  </td>
                </tr>
              ) : (
                expenses.map((expense) => (
                  <tr key={expense._id} className="border-b border-[var(--pms-border)] last:border-0">
                    <td className="px-4 py-3 text-xs">{new Date(expense.expenseDate).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3"><span className="capitalize">{expense.category.replace('_', ' ')}</span></td>
                    <td className="px-4 py-3">{expense.description}</td>
                    <td className="px-4 py-3 text-right font-bold">₹{expense.amount.toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3"><span className="capitalize">{expense.paymentMethod.replace('_', ' ')}</span>{expense.referenceNumber && <div className="text-xs text-[var(--pms-text-muted)]">{expense.referenceNumber}</div>}</td>
                    <td className="px-4 py-3">{expense.vendorName}</td>
                    <td className="px-4 py-3">{expense.notes}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Expense entry */}
      <Modal open={expenseModalOpen} onClose={() => setExpenseModalOpen(false)} title="Add Expense" subtitle="Record a new expense entry" maxWidth="max-w-2xl">
        <form onSubmit={submitExpense} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Date</label>
              <input type="date" required value={expenseForm.expenseDate} onChange={(event) => setExpenseForm({ ...expenseForm, expenseDate: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Category</label>
              <select value={expenseForm.category} onChange={(event) => setExpenseForm({ ...expenseForm, category: event.target.value as Expense['category'] })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm">
                <option value="utilities">Utilities</option>
                <option value="food_supplies">Food / Supplies</option>
                <option value="housekeeping">Housekeeping</option>
                <option value="maintenance">Maintenance</option>
                <option value="salary">Salary</option>
                <option value="marketing">Marketing</option>
                <option value="vendor_commission">Vendor Commission</option>
                <option value="water_bottle">Water Bottle</option>
                <option value="transport">Transport</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Description</label>
              <input type="text" value={expenseForm.description} onChange={(event) => setExpenseForm({ ...expenseForm, description: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Amount *</label>
              <input type="number" required min={1} value={expenseForm.amount} onChange={(event) => setExpenseForm({ ...expenseForm, amount: Number(event.target.value) })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Payment Method</label>
              <select value={expenseForm.paymentMethod} onChange={(event) => setExpenseForm({ ...expenseForm, paymentMethod: event.target.value as Payment['paymentMethod'] })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm">
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="online">Online</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Reference / Transaction ID</label>
              <input value={expenseForm.referenceNumber} onChange={(event) => setExpenseForm({ ...expenseForm, referenceNumber: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Vendor Name</label>
              <input value={expenseForm.vendorName} onChange={(event) => setExpenseForm({ ...expenseForm, vendorName: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Notes</label>
              <textarea rows={2} value={expenseForm.notes} onChange={(event) => setExpenseForm({ ...expenseForm, notes: event.target.value })} className="mt-1 w-full rounded-lg border border-[var(--pms-border)] px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setExpenseModalOpen(false)} className="rounded-lg border border-[var(--pms-border)] px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={expenseSaving} className="rounded-lg bg-[var(--pms-navy)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
              {expenseSaving ? 'Saving...' : 'Add Expense'}
            </button>
          </div>
        </form>
      </Modal>

      <div className="rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-sm font-bold text-[var(--pms-text)]">Profit / Loss Report</h2><p className="mt-1 text-xs text-[var(--pms-text-muted)]">Cash basis: payments received minus refunds and expenses recorded during the selected period.</p></div>
          <select value={reportPeriod} onChange={(event) => setReportPeriod(event.target.value as typeof reportPeriod)} className="h-9 rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 text-sm"><option value="today">Today</option><option value="month">Monthly</option><option value="six_months">Last 6 Months</option><option value="year">Yearly</option></select>
        </div>
        {profitReport && <div className="mt-3 grid gap-3 sm:grid-cols-4"><div><div className="text-xs text-[var(--pms-text-muted)]">Net Collection</div><div className="mt-1 text-lg font-bold text-emerald-700">₹{profitReport.netCollection.toLocaleString('en-IN')}</div></div><div><div className="text-xs text-[var(--pms-text-muted)]">Refunds</div><div className="mt-1 text-lg font-bold text-red-700">₹{profitReport.refunds.toLocaleString('en-IN')}</div></div><div><div className="text-xs text-[var(--pms-text-muted)]">Expenses</div><div className="mt-1 text-lg font-bold text-amber-700">₹{profitReport.expenses.toLocaleString('en-IN')}</div></div><div><div className="text-xs text-[var(--pms-text-muted)]">Profit / Loss</div><div className={`mt-1 text-lg font-bold ${profitReport.profit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>{profitReport.profit >= 0 ? '+' : '-'}₹{Math.abs(profitReport.profit).toLocaleString('en-IN')}</div></div></div>}
      </div>
    </div>
  );
}
