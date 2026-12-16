'use client';

import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Room, HousekeepingTask, Stay, Payment, StayAdditionalCharge, StayBillingSummary } from '@/lib/types';
import { apiFetch, ApiClientError } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { RoomStatusBadge } from '@/components/ui/RoomStatusBadge';
import { Plus, Trash2, IndianRupee, Receipt, LogOut } from 'lucide-react';

export function CheckInModal({
  room,
  onClose,
  onSuccess,
}: {
  room: Room | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { showToast } = useToast();
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestCount, setGuestCount] = useState(1);
  const [additionalGuests, setAdditionalGuests] = useState<Array<{ name: string; phone: string; address: string; idType: string; idNumber: string; idDocumentUrl: string }>>([]);
  const [expectedCheckOutAt, setExpectedCheckOutAt] = useState('');
  const [guestAddress, setGuestAddress] = useState('');
  const [idType, setIdType] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [discountAmount, setDiscountAmount] = useState(0);
  const [idDocumentUrl, setIdDocumentUrl] = useState('');
  const [amountReceived, setAmountReceived] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'card' | 'bank_transfer' | 'online' | 'other'>('cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [idUploading, setIdUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!room) return;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(11, 0, 0, 0);
    const localIso = new Date(
      tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000
    )
      .toISOString()
      .slice(0, 16);
    setExpectedCheckOutAt(localIso);
    setGuestName('');
    setGuestPhone('');
    setGuestAddress('');
    setIdType('');
    setIdNumber('');
    setDiscountAmount(0);
    setGuestCount(1);
    setAdditionalGuests([]);
    setAmountReceived(0);
    setPaymentMethod('cash');
    setPaymentReference('');
  }, [room]);

  const uploadPhotoId = async (file: File) => {
    setIdUploading(true);
    try {
      const body = new FormData();
      body.append('photoId', file);
      const uploaded = await apiFetch<{ url: string }>('/guests/photo-id', { method: 'POST', body });
      setIdDocumentUrl(uploaded.url);
      showToast({ type: 'success', title: 'Photo ID uploaded' });
    } catch (err) {
      showToast({ type: 'error', title: 'Photo ID upload failed', description: err instanceof ApiClientError ? err.message : 'Server error' });
    } finally {
      setIdUploading(false);
    }
  };

  const uploadAdditionalId = async (index: number, file: File) => {
    const body = new FormData(); body.append('photoId', file);
    try {
      const uploaded = await apiFetch<{ url: string }>('/guests/photo-id', { method: 'POST', body });
      setAdditionalGuests((current) => current.map((guest, guestIndex) => guestIndex === index ? { ...guest, idDocumentUrl: uploaded.url } : guest));
    } catch (err) { showToast({ type: 'error', title: 'Guest ID upload failed', description: err instanceof ApiClientError ? err.message : 'Server error' }); }
  };

  const computeAmountToPay = () => {
    if (!room) return 0;
    const checkOutMs = expectedCheckOutAt ? new Date(expectedCheckOutAt).getTime() : NaN;
    const nights = Number.isFinite(checkOutMs)
      ? Math.max(1, Math.ceil((checkOutMs - Date.now()) / 86400000))
      : 1;
    const safeRate = Number.isFinite(room.ratePerNight) ? room.ratePerNight : 0;
    const safeDiscount = Number.isFinite(discountAmount) ? discountAmount : 0;
    return Math.max(0, safeRate * nights - safeDiscount);
  };

  const amountToPay = computeAmountToPay();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room) return;
    setSubmitting(true);
    try {
      await apiFetch('/stays/check-in', {
        method: 'POST',
        body: JSON.stringify({
          roomId: room._id,
          guestName,
          guestPhone,
          guestAddress,
          idType,
          idNumber,
          idDocumentUrl,
          guestCount,
          guests: additionalGuests,
          roomRate: room.ratePerNight,
          discountAmount: Number.isFinite(discountAmount) ? discountAmount : 0,
          amountToPay,
          amountReceived: Number.isFinite(amountReceived) ? amountReceived : 0,
          paymentMethod,
          paymentReference,
          expectedCheckOutAt: expectedCheckOutAt
            ? new Date(expectedCheckOutAt).toISOString()
            : undefined,
        }),
      });
      showToast({
        type: 'success',
        title: `Room ${room.roomNumber} checked in`,
        description: `Guest: ${guestName}`,
      });
      onSuccess();
      onClose();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Check-in failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(room)}
      onClose={onClose}
      title={room ? `Check In — Room ${room.roomNumber}` : 'Check In'}
      subtitle={room ? `${room.type} · ₹${room.ratePerNight.toLocaleString('en-IN')}/night` : ''}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase text-inkMuted">
            Guest Name *
          </label>
          <input
            type="text"
            required
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="e.g. Rajesh & Meena Kapoor"
            className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm focus:border-navy focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Guest Mobile
            </label>
            <input
              type="tel"
              value={guestPhone}
              onChange={(e) => setGuestPhone(e.target.value)}
              placeholder="10-digit mobile"
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm focus:border-navy focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">
              Guests
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={guestCount}
              readOnly
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm focus:border-navy focus:outline-none"
            />
          </div>
        </div>

        <div className="rounded-md border border-borderWarm p-3">
          <div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold uppercase text-inkMuted">Other room occupants</span><button type="button" disabled={guestCount >= 10} onClick={() => { setAdditionalGuests((current) => [...current, { name: '', phone: '', address: '', idType: '', idNumber: '', idDocumentUrl: '' }]); setGuestCount((count) => Math.min(10, count + 1)); }} className="rounded border px-2 py-1 text-xs disabled:opacity-50">Add guest</button></div>
          {additionalGuests.map((guest, index) => <div key={index} className="mb-2 rounded bg-mutedSurface p-2"><div className="mb-2 flex justify-between text-xs font-semibold">Guest {index + 2}<button type="button" onClick={() => { setAdditionalGuests(current => current.filter((_, i) => i !== index)); setGuestCount(count => Math.max(1, count - 1)); }} className="text-red-700">Remove</button></div><div className="grid gap-2 sm:grid-cols-2"><input required value={guest.name} onChange={e => setAdditionalGuests(current => current.map((item, i) => i === index ? { ...item, name: e.target.value } : item))} placeholder="Guest full name" className="h-9 rounded border px-2 text-sm"/><input value={guest.phone} onChange={e => setAdditionalGuests(current => current.map((item, i) => i === index ? { ...item, phone: e.target.value } : item))} placeholder="Mobile" className="h-9 rounded border px-2 text-sm"/><input value={guest.address} onChange={e => setAdditionalGuests(current => current.map((item, i) => i === index ? { ...item, address: e.target.value } : item))} placeholder="Address" className="h-9 rounded border px-2 text-sm"/><select value={guest.idType} onChange={e => setAdditionalGuests(current => current.map((item, i) => i === index ? { ...item, idType: e.target.value } : item))} className="h-9 rounded border px-2 text-sm"><option value="">Select ID type</option><option value="aadhar">Aadhaar</option><option value="pan">PAN</option><option value="passport">Passport</option><option value="driving_license">Driving licence</option><option value="voter_id">Voter ID</option><option value="other">Other</option></select><input value={guest.idNumber} onChange={e => setAdditionalGuests(current => current.map((item, i) => i === index ? { ...item, idNumber: e.target.value } : item))} placeholder="ID number" className="h-9 rounded border px-2 text-sm"/><div><input type="file" accept="image/*,application/pdf" onChange={e => { const file = e.target.files?.[0]; if (file) void uploadAdditionalId(index, file); }} className="text-xs"/>{guest.idDocumentUrl && <a href={guest.idDocumentUrl} target="_blank" rel="noreferrer" className="ml-2 text-xs text-blue-700">View ID</a>}</div></div></div>)}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-inkMuted">
            Expected Check-Out (Default 11:00 AM)
          </label>
          <input
            type="datetime-local"
            value={expectedCheckOutAt}
            onChange={(e) => setExpectedCheckOutAt(e.target.value)}
            className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm focus:border-navy focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-inkMuted">Guest Address</label>
          <textarea
            value={guestAddress}
            onChange={(e) => setGuestAddress(e.target.value)}
            rows={2}
            placeholder="Full address"
            className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm focus:border-navy focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">Photo ID Type</label>
            <select
              value={idType}
              onChange={(e) => setIdType(e.target.value)}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
            >
              <option value="">Select ID</option>
              <option value="aadhar">Aadhar</option>
              <option value="pan">PAN</option>
              <option value="passport">Passport</option>
              <option value="driving_license">Driving License</option>
              <option value="voter_id">Voter ID</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">Photo ID Number</label>
            <input
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">Photo ID URL</label>
            <input
              type="url"
              value={idDocumentUrl}
              onChange={(e) => setIdDocumentUrl(e.target.value)}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
              placeholder="Optional: Link to photo ID"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">Upload Photo ID</label>
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                await uploadPhotoId(file);
              }}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
            />
            {idUploading && <p className="mt-1 text-xs text-inkMuted">Uploading...</p>}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">Room Rate</label>
            <input
              readOnly
              value={room?.ratePerNight || 0}
              className="mt-1 w-full rounded-md border border-borderWarm bg-mutedSurface px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">Discount</label>
            <input
              type="number"
              min={0}
              value={Number.isFinite(discountAmount) ? discountAmount : 0}
              onChange={(e) => setDiscountAmount(Math.max(0, Number(e.target.value) || 0))}
              className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">Amount to Pay</label>
            <input
              readOnly
              value={amountToPay}
              className="mt-1 w-full rounded-md border border-borderWarm bg-mutedSurface px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div><label className="block text-xs font-semibold uppercase text-inkMuted">Payment Received</label><input type="number" min={0} value={Number.isFinite(amountReceived) ? amountReceived : 0} onChange={(e) => setAmountReceived(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm" /></div>
          <div><label className="block text-xs font-semibold uppercase text-inkMuted">Payment Method</label><select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)} className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm"><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank Transfer</option><option value="online">Online</option><option value="other">Other</option></select></div>
          <div><label className="block text-xs font-semibold uppercase text-inkMuted">Reference</label><input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} className="mt-1 w-full rounded-md border border-borderWarm px-3 py-2 text-sm" /></div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg bg-[var(--pms-btn-gray)] px-4 text-sm font-medium text-[var(--pms-btn-gray-text)] hover:bg-[var(--pms-btn-gray-hover)] transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-9 rounded-lg bg-[var(--pms-navy)] px-4 text-sm font-semibold text-white hover:bg-[var(--pms-navy-hover)] transition-colors disabled:opacity-60"
          >
            {submitting ? 'Checking In...' : 'Confirm Check In'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function RoomHistoryModal({
  room,
  onClose,
}: {
  room: Room | null;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<{
    room: Room;
    tasks: HousekeepingTask[];
    stays: Stay[];
  } | null>(null);

  useEffect(() => {
    if (!room) {
      setHistory(null);
      return;
    }
    setLoading(true);
    apiFetch<{ room: Room; tasks: HousekeepingTask[]; stays: Stay[] }>(
      `/rooms/${room._id}/history`
    )
      .then(setHistory)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [room]);

  return (
    <Modal
      open={Boolean(room)}
      onClose={onClose}
      title={room ? `Room ${room.roomNumber} — Permanent History` : 'Room History'}
      subtitle={room ? `Floor ${room.floor} · ${room.type}` : ''}
      maxWidth="max-w-3xl"
    >
      {loading ? (
        <div className="py-10 text-center text-sm text-inkMuted">
          Loading room records...
        </div>
      ) : history ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between rounded-md bg-mutedSurface px-4 py-2.5">
            <span className="text-xs font-medium text-ink">Current Status</span>
            <RoomStatusBadge status={history.room.status} />
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-inkMuted mb-2.5">
              Housekeeping Verification History ({history.tasks.length})
            </h3>
            {history.tasks.length === 0 ? (
              <p className="text-xs text-inkMuted">No housekeeping tasks logged yet.</p>
            ) : (
              <div className="space-y-4">
                {history.tasks.map((t) => (
                  <div
                    key={t._id}
                    className="rounded-md border border-borderWarm p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs">
                        <span className="font-semibold text-ink uppercase">
                          {t.status.replace('_', ' ')}
                        </span>
                        <span className="text-inkMuted ml-2">
                          Cycle #{t.submissionCycle} · Staff:{' '}
                          {t.acceptedBy?.name || 'Unassigned'}
                        </span>
                      </div>
                      <span className="text-[11px] text-inkMuted">
                        {t.reviewedAt
                          ? `Reviewed ${new Date(t.reviewedAt).toLocaleString('en-IN')}`
                          : t.submittedAt
                          ? `Submitted ${new Date(t.submittedAt).toLocaleString('en-IN')}`
                          : ''}
                      </span>
                    </div>
                    {t.rejectionReason && (
                      <p className="rounded bg-red-50 px-2.5 py-1.5 text-xs text-red-800">
                        Rejection reason: {t.rejectionReason}
                      </p>
                    )}
                    {t.photos && t.photos.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {t.photos.map((p) => (
                          <a
                            key={p._id}
                            href={p.url}
                            target="_blank"
                            rel="noreferrer"
                            className="group block rounded border border-borderWarm overflow-hidden"
                          >
                            <img
                              src={p.url}
                              alt={p.photoType}
                              className="h-20 w-full object-cover group-hover:opacity-90"
                            />
                            <div className="bg-mutedSurface px-1.5 py-1 text-[10px] font-medium text-ink capitalize truncate">
                              {p.photoType.replace(/_/g, ' ')} · c{p.submissionCycle}
                            </div>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-inkMuted mb-2">
              Recent Stays ({history.stays.length})
            </h3>
            {history.stays.length === 0 ? (
              <p className="text-xs text-inkMuted">No stay history yet.</p>
            ) : (
              <div className="divide-y divide-borderWarm rounded-md border border-borderWarm">
                {history.stays.map((s) => (
                  <div key={s._id} className="px-3 py-3 text-xs">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="font-medium text-ink">{s.guestName}</span>
                        <span className="ml-2 text-inkMuted">
                          In: {new Date(s.checkInAt).toLocaleDateString('en-IN')}
                        </span>
                        {s.guestPhone && (
                          <div className="mt-1 text-inkMuted">Mobile: {s.guestPhone}</div>
                        )}
                        {s.guestAddress && (
                          <div className="mt-1 text-inkMuted">Address: {s.guestAddress}</div>
                        )}
                        {(s.idType || s.idNumber) && (
                          <div className="mt-1 text-inkMuted">
                            ID: {s.idType || 'Document'} · {s.idNumber || 'Not provided'}
                          </div>
                        )}
                        {s.idDocumentUrl && (
                          <a
                            href={s.idDocumentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-block font-semibold text-blue-700"
                          >
                            View Photo ID
                          </a>
                        )}
                        {s.guests?.map((occupant, index) => (
                          <div key={occupant._id || index} className="mt-2 rounded bg-mutedSurface px-2 py-1.5">
                            <div className="font-semibold">Occupant: {occupant.name}</div>
                            <div>{occupant.phone || 'No mobile'} · {occupant.idType || 'ID not recorded'} {occupant.idNumber ? `· ${occupant.idNumber}` : ''}</div>
                            {occupant.idDocumentUrl && <a href={occupant.idDocumentUrl} target="_blank" rel="noreferrer" className="font-semibold text-blue-700">Open ID document</a>}
                          </div>
                        ))}
                        {s.additionalCharges && s.additionalCharges.length > 0 && (
                          <div className="mt-1.5 space-y-0.5 rounded bg-amber-50/70 px-2 py-1 text-[11px] text-amber-950">
                            <div className="font-semibold">Extra Charges:</div>
                            {s.additionalCharges.map((charge) => (
                              <div key={charge._id} className="flex justify-between">
                                <span>{charge.description}</span>
                                <b>₹{charge.amount.toLocaleString('en-IN')}</b>
                              </div>
                            ))}
                          </div>
                        )}
                        {s.payments?.map((payment) => (
                          <div key={payment._id} className="mt-1 flex justify-between text-inkMuted">
                            <span>{payment.receiptNumber} · {payment.paymentMethod} · {new Date(payment.paidAt).toLocaleDateString('en-IN')}</span>
                            <b>₹{payment.amount.toLocaleString('en-IN')}</b>
                          </div>
                        ))}
                        <div className="mt-1 text-inkMuted tabular-nums">
                          Room Net: ₹{(s.amountToPay || 0).toLocaleString('en-IN')}
                          {s.billing ? (
                            <>
                              {' '}· Extras: ₹{s.billing.additionalChargesTotal.toLocaleString('en-IN')} · Paid: ₹
                              {s.billing.paidAmount.toLocaleString('en-IN')} ·{' '}
                              <span className={s.billing.balanceDue > 0 ? 'font-semibold text-red-700' : 'font-semibold text-emerald-700'}>
                                {s.billing.balanceDue > 0 ? `Due: ₹${s.billing.balanceDue.toLocaleString('en-IN')}` : 'Settled'}
                              </span>
                            </>
                          ) : (
                            <> · Discount: ₹{(s.discountAmount || 0).toLocaleString('en-IN')}</>
                          )}
                        </div>
                      </div>
                      <span className="text-inkMuted whitespace-nowrap">
                        {s.status === 'active'
                          ? 'Currently staying'
                          : `Out (${s.checkOutType}): ${
                              s.actualCheckOutAt
                                ? new Date(s.actualCheckOutAt).toLocaleString('en-IN')
                                : ''
                            }`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

interface StayFolioResponse {
  stay: Stay;
  room: Room;
  booking?: { _id: string; bookingNumber: string; status: string } | null;
  additionalCharges: StayAdditionalCharge[];
  payments: Payment[];
  summary: StayBillingSummary;
}

const QUICK_EXTRAS = [
  { label: 'Water Bottle', amount: 20 },
  { label: 'Tea / Coffee', amount: 40 },
  { label: 'Breakfast', amount: 250 },
  { label: 'Laundry', amount: 150 },
  { label: 'Extra Bed', amount: 500 },
];

export function RoomFolioModal({
  room,
  canOperateStays,
  onClose,
  onUpdated,
}: {
  room: Room | null;
  canOperateStays: boolean;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [folio, setFolio] = useState<StayFolioResponse | null>(null);
  const [chargeDesc, setChargeDesc] = useState('');
  const [chargeAmount, setChargeAmount] = useState('');
  const [addingCharge, setAddingCharge] = useState(false);

  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'upi' | 'card' | 'bank_transfer' | 'online' | 'other'>('cash');
  const [payReference, setPayReference] = useState('');
  const [collectingPay, setCollectingPay] = useState(false);

  const loadFolio = async (stayId: string) => {
    setLoading(true);
    try {
      const data = await apiFetch<StayFolioResponse>(`/stays/${stayId}/folio`);
      setFolio(data);
      setPayAmount(data.summary.balanceDue > 0 ? String(data.summary.balanceDue) : '');
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load room folio',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!room?.currentStayId?._id) {
      setFolio(null);
      return;
    }
    setChargeDesc('');
    setChargeAmount('');
    setPayReference('');
    void loadFolio(room.currentStayId._id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  const handleAddCharge = async (desc: string, amt: number) => {
    if (!folio) return;
    if (!desc.trim() || !Number.isFinite(amt) || amt <= 0) {
      showToast({ type: 'error', title: 'Enter description and positive amount' });
      return;
    }
    setAddingCharge(true);
    try {
      await apiFetch('/accounting/additional-charge', {
        method: 'POST',
        body: JSON.stringify({
          stayId: folio.stay._id,
          description: desc.trim(),
          amount: amt,
        }),
      });
      showToast({ type: 'success', title: `Added ${desc.trim()} (₹${amt})` });
      setChargeDesc('');
      setChargeAmount('');
      await loadFolio(folio.stay._id);
      onUpdated();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to add extra charge',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setAddingCharge(false);
    }
  };

  const handleRemoveCharge = async (chargeId: string) => {
    if (!folio) return;
    try {
      await apiFetch(`/accounting/additional-charge/${folio.stay._id}/${chargeId}`, {
        method: 'DELETE',
      });
      showToast({ type: 'info', title: 'Extra charge removed' });
      await loadFolio(folio.stay._id);
      onUpdated();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to remove charge',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    }
  };

  const handleCollectPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folio) return;
    const amount = Number(payAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast({ type: 'error', title: 'Enter a valid payment amount' });
      return;
    }
    setCollectingPay(true);
    try {
      const paymentType =
        folio.summary.additionalChargesTotal > 0 &&
        folio.summary.paidAmount >= folio.summary.netRoomCharges
          ? 'additional_charge'
          : 'room_charge';
      await apiFetch('/accounting', {
        method: 'POST',
        body: JSON.stringify({
          stayId: folio.stay._id,
          bookingId: folio.summary.bookingId || undefined,
          payerName: folio.stay.guestName,
          payerPhone: folio.stay.guestPhone || '',
          type: paymentType,
          direction: 'received',
          amount,
          paymentMethod: payMethod,
          referenceNumber: payReference.trim(),
          notes: `Room ${room?.roomNumber || ''} folio payment`,
        }),
      });
      showToast({
        type: 'success',
        title: `Collected ₹${amount.toLocaleString('en-IN')}`,
        description: `Room ${room?.roomNumber || ''} · ${payMethod.toUpperCase()}`,
      });
      setPayReference('');
      await loadFolio(folio.stay._id);
      onUpdated();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Payment failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setCollectingPay(false);
    }
  };

  return (
    <Modal
      open={Boolean(room)}
      onClose={onClose}
      title={room ? `Room ${room.roomNumber} — Stay Folio & Extra Charges` : 'Room Folio'}
      subtitle={
        folio
          ? `Guest: ${folio.stay.guestName}${
              folio.summary.bookingNumber ? ` · Booking ${folio.summary.bookingNumber}` : ' · Walk-in Stay'
            }`
          : ''
      }
      maxWidth="max-w-3xl"
    >
      {loading && !folio ? (
        <div className="py-10 text-center text-sm text-inkMuted">Loading room folio...</div>
      ) : folio ? (
        <div className="space-y-5">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg border border-borderWarm bg-mutedSurface p-3">
              <p className="text-[11px] font-semibold uppercase text-inkMuted">Room Charge</p>
              <p className="mt-1 text-lg font-bold text-ink tabular-nums">
                ₹{folio.summary.netRoomCharges.toLocaleString('en-IN')}
              </p>
              {folio.summary.discountAmount > 0 && (
                <p className="text-[11px] text-inkMuted">
                  Incl. ₹{folio.summary.discountAmount.toLocaleString('en-IN')} discount
                </p>
              )}
            </div>
            <div className="rounded-lg border border-borderWarm bg-mutedSurface p-3">
              <p className="text-[11px] font-semibold uppercase text-inkMuted">Extra Charges</p>
              <p className="mt-1 text-lg font-bold text-amber-700 tabular-nums">
                ₹{folio.summary.additionalChargesTotal.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-inkMuted">{folio.additionalCharges.length} item(s)</p>
            </div>
            <div className="rounded-lg border border-borderWarm bg-mutedSurface p-3">
              <p className="text-[11px] font-semibold uppercase text-inkMuted">Paid So Far</p>
              <p className="mt-1 text-lg font-bold text-emerald-700 tabular-nums">
                ₹{folio.summary.paidAmount.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-inkMuted">
                {folio.payments.length} receipt(s)
              </p>
            </div>
            <div
              className={`rounded-lg border p-3 ${
                folio.summary.balanceDue > 0
                  ? 'border-rose-200 bg-rose-50'
                  : 'border-emerald-200 bg-emerald-50'
              }`}
            >
              <p className="text-[11px] font-semibold uppercase text-inkMuted">Room Dues</p>
              <p
                className={`mt-1 text-lg font-bold tabular-nums ${
                  folio.summary.balanceDue > 0 ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {folio.summary.balanceDue > 0
                  ? `₹${folio.summary.balanceDue.toLocaleString('en-IN')}`
                  : 'Paid in Full'}
              </p>
              {folio.summary.isBookingLinked && folio.summary.bookingBalanceDue != null && (
                <p className="text-[11px] text-inkMuted tabular-nums">
                  Booking Due: ₹{folio.summary.bookingBalanceDue.toLocaleString('en-IN')}
                </p>
              )}
            </div>
          </div>

          {/* Add Extra Charge */}
          <div className="rounded-lg border border-borderWarm p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-inkMuted">
                Extra Charges (Water Bottle, Tea, Food, Laundry)
              </h4>
            </div>

            {canOperateStays && folio.stay.status === 'active' && (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_EXTRAS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={addingCharge}
                      onClick={() => handleAddCharge(preset.label, preset.amount)}
                      className="inline-flex items-center gap-1 rounded-full border border-borderWarm bg-mutedSurface px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-[var(--pms-navy)] hover:text-white disabled:opacity-50"
                    >
                      <Plus className="h-3 w-3" />
                      {preset.label} · ₹{preset.amount}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                  <input
                    value={chargeDesc}
                    onChange={(e) => setChargeDesc(e.target.value)}
                    placeholder="Item name (e.g. 2x Water Bottle, Dinner)"
                    className="sm:col-span-6 h-9 rounded-md border border-borderWarm px-3 text-sm focus:border-navy focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    value={chargeAmount}
                    onChange={(e) => setChargeAmount(e.target.value)}
                    placeholder="Amount (₹)"
                    className="sm:col-span-3 h-9 rounded-md border border-borderWarm px-3 text-sm focus:border-navy focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={addingCharge}
                    onClick={() => handleAddCharge(chargeDesc, Number(chargeAmount))}
                    className="sm:col-span-3 inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-[var(--pms-navy)] px-3 text-xs font-semibold text-white hover:bg-[var(--pms-navy-hover)] disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Extra
                  </button>
                </div>
              </>
            )}

            {folio.additionalCharges.length === 0 ? (
              <p className="text-xs text-inkMuted">No extra charges added to this room yet.</p>
            ) : (
              <div className="divide-y divide-borderWarm rounded-md border border-borderWarm">
                {folio.additionalCharges.map((item) => (
                  <div
                    key={item._id}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-ink">{item.description}</span>
                      <span className="ml-2 text-inkMuted">
                        {new Date(item.addedAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {typeof item.addedBy === 'object' && item.addedBy?.name
                          ? ` · by ${item.addedBy.name}`
                          : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-ink tabular-nums">
                        ₹{item.amount.toLocaleString('en-IN')}
                      </span>
                      {canOperateStays && folio.stay.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCharge(item._id)}
                          title="Remove extra charge"
                          className="rounded p-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Collect Payment Mid-Stay */}
          {canOperateStays && (
            <form
              onSubmit={handleCollectPayment}
              className="rounded-lg border border-borderWarm bg-mutedSurface/60 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-inkMuted">
                  <IndianRupee className="h-3.5 w-3.5 text-emerald-700" />
                  Collect Room Payment (Mid-Stay or Dues)
                </h4>
                {folio.summary.balanceDue > 0 && (
                  <button
                    type="button"
                    onClick={() => setPayAmount(String(folio.summary.balanceDue))}
                    className="text-xs font-semibold text-[var(--pms-navy)] underline"
                  >
                    Fill Due (₹{folio.summary.balanceDue.toLocaleString('en-IN')})
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="number"
                  min={1}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="Amount (₹)"
                  className="sm:col-span-3 h-9 rounded-md border border-borderWarm bg-white px-3 text-sm focus:border-navy focus:outline-none"
                />
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as typeof payMethod)}
                  className="sm:col-span-3 h-9 rounded-md border border-borderWarm bg-white px-2.5 text-sm"
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="online">Online</option>
                  <option value="other">Other</option>
                </select>
                <input
                  value={payReference}
                  onChange={(e) => setPayReference(e.target.value)}
                  placeholder="Ref / UPI ID (optional)"
                  className="sm:col-span-3 h-9 rounded-md border border-borderWarm bg-white px-3 text-sm focus:border-navy focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={collectingPay}
                  className="sm:col-span-3 inline-flex h-9 items-center justify-center rounded-md bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {collectingPay ? 'Saving...' : 'Collect Payment'}
                </button>
              </div>
            </form>
          )}

          {/* Room Payments Ledger */}
          <div>
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-inkMuted mb-2">
              <Receipt className="h-3.5 w-3.5" />
              Payment Receipts ({folio.payments.length})
            </h4>
            {folio.payments.length === 0 ? (
              <p className="text-xs text-inkMuted">No payments recorded for this stay yet.</p>
            ) : (
              <div className="divide-y divide-borderWarm rounded-md border border-borderWarm">
                {folio.payments.map((p) => (
                  <div
                    key={p._id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-ink">{p.receiptNumber}</span>
                      <span className="ml-2 rounded bg-mutedSurface px-1.5 py-0.5 text-[10px] font-medium uppercase text-inkMuted">
                        {p.type.replace(/_/g, ' ')}
                      </span>
                      <span className="ml-2 text-inkMuted uppercase">{p.paymentMethod}</span>
                      {p.referenceNumber && (
                        <span className="ml-2 text-inkMuted">Ref: {p.referenceNumber}</span>
                      )}
                      {!p.stayId && (
                        <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                          Booking Advance
                        </span>
                      )}
                    </div>
                    <div className="text-right tabular-nums">
                      <span
                        className={`font-bold ${
                          p.direction === 'refund' ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {p.direction === 'refund' ? '-' : '+'}₹{p.amount.toLocaleString('en-IN')}
                      </span>
                      <span className="ml-2 text-inkMuted">
                        {new Date(p.paidAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

export function CheckOutModal({
  room,
  onClose,
  onCheckedOut,
}: {
  room: Room | null;
  onClose: () => void;
  onCheckedOut: () => void;
}) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [folio, setFolio] = useState<StayFolioResponse | null>(null);
  const [collectAmount, setCollectAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'card' | 'bank_transfer' | 'online' | 'other'>('cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!room?.currentStayId?._id) {
      setFolio(null);
      return;
    }
    setLoading(true);
    setPaymentReference('');
    setPaymentMethod('cash');
    apiFetch<StayFolioResponse>(`/stays/${room.currentStayId._id}/folio`)
      .then((data) => {
        setFolio(data);
        setCollectAmount(data.summary.balanceDue > 0 ? data.summary.balanceDue : 0);
      })
      .catch(() => {
        const fallbackDue = room.currentStayId?.billing?.balanceDue ?? 0;
        setCollectAmount(fallbackDue);
      })
      .finally(() => setLoading(false));
  }, [room]);

  const handleConfirmCheckOut = async () => {
    if (!room?.currentStayId?._id) {
      showToast({
        type: 'error',
        title: 'No active stay found',
        description: `Room ${room?.roomNumber || ''} has no linked guest stay.`,
      });
      onClose();
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch(`/stays/${room.currentStayId._id}/check-out`, {
        method: 'POST',
        body: JSON.stringify({
          paymentAmount: Number.isFinite(collectAmount) && collectAmount > 0 ? collectAmount : 0,
          paymentMethod,
          paymentReference: paymentReference.trim(),
        }),
      });
      showToast({
        type: 'success',
        title: `Room ${room.roomNumber} checked out`,
        description:
          collectAmount > 0
            ? `Collected ₹${collectAmount.toLocaleString('en-IN')} & housekeeping notified.`
            : 'Housekeeping task created automatically.',
      });
      onCheckedOut();
      onClose();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Check-out failed',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const summary = folio?.summary || room?.currentStayId?.billing || null;
  const balanceDue = summary?.balanceDue ?? 0;

  return (
    <Modal
      open={Boolean(room)}
      onClose={onClose}
      title={room ? `Check Out — Room ${room.roomNumber}` : 'Check Out'}
      subtitle={
        room?.currentStayId
          ? `Guest: ${room.currentStayId.guestName}`
          : 'Complete stay and send room to Housekeeping'
      }
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        {loading ? (
          <div className="py-6 text-center text-sm text-inkMuted">Checking room bill & dues...</div>
        ) : (
          <>
            {summary && (
              <div className="rounded-lg border border-borderWarm bg-mutedSurface p-3.5 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-inkMuted">Room Charges (Net)</span>
                  <span className="font-semibold text-ink tabular-nums">
                    ₹{summary.netRoomCharges.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-inkMuted">Extra Charges (Water, Food, etc.)</span>
                  <span className="font-semibold text-amber-800 tabular-nums">
                    ₹{summary.additionalChargesTotal.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-inkMuted">Paid So Far</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    ₹{summary.paidAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between border-t border-borderWarm pt-2 text-sm">
                  <span className="font-bold text-ink">Pending Dues</span>
                  <span
                    className={`font-bold tabular-nums ${
                      balanceDue > 0 ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {balanceDue > 0 ? `₹${balanceDue.toLocaleString('en-IN')}` : '₹0 (Settled)'}
                  </span>
                </div>
              </div>
            )}

            {balanceDue > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-amber-900">
                  Settle Dues at Check-Out (or enter 0 if settling later)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase text-inkMuted">
                      Collect Now (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={Number.isFinite(collectAmount) ? collectAmount : 0}
                      onChange={(e) => setCollectAmount(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1 h-9 w-full rounded-md border border-borderWarm bg-white px-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase text-inkMuted">
                      Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                      className="mt-1 h-9 w-full rounded-md border border-borderWarm bg-white px-2 text-sm"
                    >
                      <option value="cash">Cash</option>
                      <option value="upi">UPI</option>
                      <option value="card">Card</option>
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="online">Online</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase text-inkMuted">
                      Ref / UPI ID
                    </label>
                    <input
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder="Optional"
                      className="mt-1 h-9 w-full rounded-md border border-borderWarm bg-white px-2.5 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            <p className="text-xs text-inkMuted">
              Checking out will end the active stay, switch Room {room?.roomNumber} to{' '}
              <b>Cleaning</b>, and notify Housekeeping.
            </p>
          </>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg bg-[var(--pms-btn-gray)] px-4 text-sm font-medium text-[var(--pms-btn-gray-text)] hover:bg-[var(--pms-btn-gray-hover)]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting || loading}
            onClick={handleConfirmCheckOut}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--st-occ-text)] px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" />
            {submitting
              ? 'Checking Out...'
              : collectAmount > 0
              ? `Collect ₹${collectAmount.toLocaleString('en-IN')} & Check Out`
              : 'Confirm Check Out'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
