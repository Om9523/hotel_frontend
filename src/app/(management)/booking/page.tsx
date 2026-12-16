'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, CalendarDays, Search, BedDouble, Eye, Users, ClipboardList, Trash2, Upload, FileText, UserPlus, CheckCircle2, CreditCard } from 'lucide-react';
import { apiFetch, ApiClientError, API_BASE } from '@/lib/api';
import { Booking, PaymentMethod, Room, Vendor } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { TableSkeleton, EmptyState } from '@/components/ui/Feedback';

const roomTypes = ['Standard', 'Deluxe', 'Executive', 'Suite'] as const;
type GuestInput = { name: string; phone: string; address: string; idType: '' | 'aadhar' | 'pan' | 'passport' | 'driving_license' | 'voter_id' | 'other'; idNumber: string; idDocumentUrl: string };
type BookingRoomInput = { roomType: (typeof roomTypes)[number]; guestName: string; guestPhone: string; guestAddress: string; guestCount: number; discountAmount: number; guests: GuestInput[] };
const emptyGuest = (): GuestInput => ({ name: '', phone: '', address: '', idType: '', idNumber: '', idDocumentUrl: '' });
const emptyBookingRoom = (): BookingRoomInput => ({ roomType: 'Deluxe', guestName: '', guestPhone: '', guestAddress: '', guestCount: 1, discountAmount: 0, guests: [emptyGuest()] });

function toLocalInput(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function resolveMediaUrl(url?: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const origin = API_BASE.replace(/\/api\/?$/, '');
  return `${origin}${url.startsWith('/') ? url : `/${url}`}`;
}

function isImageUrl(url?: string): boolean {
  if (!url) return false;
  return !url.toLowerCase().includes('.pdf');
}

function getRoomIdDocs(room: any, roomIndex: number, booking?: any): Array<{ name: string; phone?: string; idType?: string; idNumber?: string; idDocumentUrl?: string }> {
  if (Array.isArray(room.guests) && room.guests.length > 0) {
    return room.guests.map((g: any, idx: number) => ({
      name: g.name || room.guestName || booking?.guestName || 'Guest',
      phone: g.phone || (idx === 0 ? room.guestPhone : ''),
      idType: g.idType || (idx === 0 ? room.idType : ''),
      idNumber: g.idNumber || (idx === 0 ? room.idNumber : ''),
      idDocumentUrl: g.idDocumentUrl || (idx === 0 ? room.idDocumentUrl : ''),
    }));
  }
  const fallbackDoc = room.idDocumentUrl || (roomIndex === 0 ? booking?.idDocumentUrl : '');
  const fallbackName = room.guestName || (roomIndex === 0 ? booking?.guestName : '');
  if (!fallbackName && !fallbackDoc) return [];
  return [
    {
      name: fallbackName || 'Room Guest',
      phone: room.guestPhone || (roomIndex === 0 ? booking?.guestPhone : ''),
      idType: room.idType || (roomIndex === 0 ? booking?.idType : ''),
      idNumber: room.idNumber || (roomIndex === 0 ? booking?.idNumber : ''),
      idDocumentUrl: fallbackDoc || '',
    },
  ];
}

export default function BookingPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [guestRecords, setGuestRecords] = useState<any[]>([]);
  const [roomInventory, setRoomInventory] = useState<Room[]>([]);
  const [pageView, setPageView] = useState<'guests' | 'bookings'>('guests');
  const [selectedGuest, setSelectedGuest] = useState<any>(null);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState('');
  const [saving, setSaving] = useState(false);
  const [cancelBooking, setCancelBooking] = useState<Booking | null>(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [idUploading, setIdUploading] = useState(false);
  const [roomUploadingKey, setRoomUploadingKey] = useState<string | null>(null);
  const [folioBooking, setFolioBooking] = useState<Booking | null>(null);
  const [folio, setFolio] = useState<any>(null);
  const [folioLoading, setFolioLoading] = useState(false);
  const [folioTab, setFolioTab] = useState<'rooms' | 'guests' | 'payments'>('rooms');
  const [folioRoomsMap, setFolioRoomsMap] = useState<Record<string, string>>({});
  const [folioAvailRooms, setFolioAvailRooms] = useState<Room[]>([]);
  const [allocatingRoomId, setAllocatingRoomId] = useState<string | null>(null);
  const [checkingInRoomId, setCheckingInRoomId] = useState<string | null>(null);
  const [cancelRoomTarget, setCancelRoomTarget] = useState<{ booking: Booking; roomId: string; label: string } | null>(null);
  const [cancellingRoom, setCancellingRoom] = useState(false);
  const [editingFolioRoomId, setEditingFolioRoomId] = useState<string | null>(null);
  const [folioRoomGuests, setFolioRoomGuests] = useState<GuestInput[]>([]);
  const [savingRoomGuests, setSavingRoomGuests] = useState(false);
  const [folioUploadIdx, setFolioUploadIdx] = useState<number | null>(null);
  const [leadIdUploading, setLeadIdUploading] = useState(false);
  const [collectPayAmount, setCollectPayAmount] = useState('');
  const [collectPayMethod, setCollectPayMethod] = useState<PaymentMethod>('cash');
  const [collectPayRef, setCollectPayRef] = useState('');
  const [collectingPay, setCollectingPay] = useState(false);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundMethod, setRefundMethod] = useState<PaymentMethod>('cash');
  const [refundRef, setRefundRef] = useState('');
  const [recordingRefund, setRecordingRefund] = useState(false);
  const [chargeDescription, setChargeDescription] = useState('');
  const [chargeAmount, setChargeAmount] = useState(0);
  const [chargeStayId, setChargeStayId] = useState('');
  const [advancePaymentMethod, setAdvancePaymentMethod] = useState<PaymentMethod>('cash');
  const [advanceReference, setAdvanceReference] = useState('');

  const canWrite = user?.role === 'manager' || user?.role === 'reception';
  const [form, setForm] = useState({
    source: 'direct' as 'direct' | 'vendor',
    vendorId: '',
    vendorReference: '',
    guestName: '',
    guestPhone: '',
    guestAddress: '',
    idType: '' as '' | 'aadhar' | 'pan' | 'passport' | 'driving_license' | 'voter_id' | 'other',
    idNumber: '',
    idDocumentUrl: '',
    guestCount: 1,
    grossAmount: 0,
    discountAmount: 0,
    amountToPay: 0,
    checkInAt: toLocalInput(new Date()),
    checkOutAt: toLocalInput(new Date(Date.now() + 86400000)),
    advanceAmount: 0,
    paymentStatus: 'not_paid' as 'not_paid' | 'partial' | 'paid',
    notes: '',
    rooms: [emptyBookingRoom()],
  });

  const loadBookings = useCallback(async () => {
    try {
      const data = await apiFetch<Booking[]>('/bookings');
      setBookings(data);
    } catch (err) {
      showToast({ type: 'error', title: 'Failed to load bookings', description: err instanceof ApiClientError ? err.message : undefined });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadGuests = useCallback(async () => {
    try { setGuestRecords(await apiFetch<any[]>('/guests')); }
    catch (err) { showToast({ type: 'error', title: 'Failed to load guest register', description: err instanceof ApiClientError ? err.message : undefined }); }
  }, [showToast]);

  useEffect(() => {
    loadBookings();
    loadGuests();
    apiFetch<Vendor[]>('/vendors?isActive=true').then(setVendors).catch(() => {});
    apiFetch<Room[]>('/rooms').then(setRoomInventory).catch(() => {});
  }, [loadBookings, loadGuests]);

  const openCreate = () => {
    const now = new Date();
    setForm({
      source: 'direct', vendorId: '', vendorReference: '', guestName: '', guestPhone: '', guestAddress: '', idType: '', idNumber: '', idDocumentUrl: '', guestCount: 1,
      grossAmount: 0, discountAmount: 0, amountToPay: 0,
      checkInAt: toLocalInput(now), checkOutAt: toLocalInput(new Date(now.getTime() + 86400000)),
      advanceAmount: 0, paymentStatus: 'not_paid', notes: '',
      rooms: [emptyBookingRoom()],
    });
    setAdvancePaymentMethod('cash');
    setAdvanceReference('');
    setCreateError('');
    setCreateOpen(true);
  };

  const stayNights = Math.max(1, Math.ceil((new Date(form.checkOutAt).getTime() - new Date(form.checkInAt).getTime()) / 86400000));
  const getMinRateForType = useCallback((roomType: BookingRoomInput['roomType']) => {
    const rates = roomInventory.filter((room) => room.type === roomType).map((room) => room.ratePerNight);
    return rates.length ? Math.min(...rates) : 0;
  }, [roomInventory]);

  const roomPricingBreakdown = form.rooms.map((requestedRoom, idx) => {
    const ratePerNight = getMinRateForType(requestedRoom.roomType);
    const roomGross = ratePerNight * stayNights;
    const roomDiscount = Math.min(Math.max(0, Number(requestedRoom.discountAmount) || 0), roomGross);
    const roomNet = Math.max(0, roomGross - roomDiscount);
    return { idx, roomType: requestedRoom.roomType, ratePerNight, roomGross, roomDiscount, roomNet };
  });

  const computedGrossTotal = roomPricingBreakdown.reduce((sum, item) => sum + item.roomGross, 0);
  const computedDiscountTotal = roomPricingBreakdown.reduce((sum, item) => sum + item.roomDiscount, 0);
  const computedNetTotal = Math.max(0, computedGrossTotal - computedDiscountTotal);

  useEffect(() => {
    if (!createOpen) return;
    setForm((current) => {
      if (
        current.grossAmount === computedGrossTotal &&
        current.discountAmount === computedDiscountTotal &&
        current.amountToPay === computedNetTotal
      ) {
        return current;
      }
      return {
        ...current,
        grossAmount: computedGrossTotal,
        discountAmount: computedDiscountTotal,
        amountToPay: computedNetTotal,
      };
    });
  }, [createOpen, computedGrossTotal, computedDiscountTotal, computedNetTotal]);

  const uploadPhotoId = async (file: File) => {
    setIdUploading(true);
    try {
      const body = new FormData();
      body.append('photoId', file);
      const uploaded = await apiFetch<{ url: string }>(`/guests/photo-id`, { method: 'POST', body });
      setForm((current) => ({ ...current, idDocumentUrl: uploaded.url }));
      showToast({ type: 'success', title: 'Photo ID uploaded' });
    } catch (err) {
      showToast({ type: 'error', title: 'Photo ID upload failed', description: err instanceof ApiClientError ? err.message : 'Server error' });
    } finally {
      setIdUploading(false);
    }
  };

  const uploadRoomPhotoId = async (roomIndex: number, guestIndex: number, file: File) => {
    const key = `${roomIndex}-${guestIndex}`;
    setRoomUploadingKey(key);
    const body = new FormData(); body.append('photoId', file);
    try {
      const uploaded = await apiFetch<{ url: string }>('/guests/photo-id', { method: 'POST', body });
      setForm((current) => ({ ...current, rooms: current.rooms.map((room, index) => index !== roomIndex ? room : ({ ...room, guests: room.guests.map((guest, index2) => index2 === guestIndex ? { ...guest, idDocumentUrl: uploaded.url } : guest) })) }));
      showToast({ type: 'success', title: 'Guest ID uploaded' });
    } catch (err) {
      showToast({ type: 'error', title: 'Photo ID upload failed', description: err instanceof ApiClientError ? err.message : 'Server error' });
    } finally {
      setRoomUploadingKey(null);
    }
  };

  const copyLeadGuestToRoom = (roomIndex: number) => {
    setForm((current) => ({
      ...current,
      rooms: current.rooms.map((room, idx) => {
        if (idx !== roomIndex) return room;
        const nextGuests = [...room.guests];
        nextGuests[0] = {
          name: current.guestName || nextGuests[0]?.name || '',
          phone: current.guestPhone || nextGuests[0]?.phone || '',
          address: current.guestAddress || nextGuests[0]?.address || '',
          idType: current.idType || nextGuests[0]?.idType || '',
          idNumber: current.idNumber || nextGuests[0]?.idNumber || '',
          idDocumentUrl: current.idDocumentUrl || nextGuests[0]?.idDocumentUrl || '',
        };
        return {
          ...room,
          guestName: nextGuests[0].name,
          guestPhone: nextGuests[0].phone,
          guestAddress: nextGuests[0].address,
          guests: nextGuests,
        };
      }),
    }));
  };

  const updateRoomInput = (roomIndex: number, patch: Partial<BookingRoomInput>) => {
    setForm((current) => ({ ...current, rooms: current.rooms.map((room, index) => index === roomIndex ? { ...room, ...patch } : room) }));
  };

  const submitCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    setCreateError('');
    if (form.advanceAmount > computedNetTotal) {
      setCreateError(`Advance received (₹${form.advanceAmount}) cannot exceed Total Amount to Pay (₹${computedNetTotal}).`);
      return;
    }
    setSaving(true);
    try {
      const preparedRooms = form.rooms.map((room, roomIdx) => {
        const namedGuests = room.guests.filter((g) => g.name.trim().length >= 2);
        const primary = namedGuests[0];
        const ratePerNight = getMinRateForType(room.roomType);
        const roomGross = ratePerNight * stayNights;
        const roomDiscount = Math.min(Math.max(0, Number(room.discountAmount) || 0), roomGross);
        const roomNet = Math.max(0, roomGross - roomDiscount);
        return {
          ...room,
          ratePerNight,
          discountAmount: roomDiscount,
          amountToPay: roomNet,
          guestName: primary?.name || form.guestName,
          guestPhone: primary?.phone || form.guestPhone,
          guestAddress: primary?.address || form.guestAddress,
          idType: primary?.idType || (roomIdx === 0 ? form.idType : ''),
          idNumber: primary?.idNumber || (roomIdx === 0 ? form.idNumber : ''),
          idDocumentUrl: primary?.idDocumentUrl || (roomIdx === 0 ? form.idDocumentUrl : ''),
          guestCount: Math.max(1, namedGuests.length || room.guestCount),
          guests: namedGuests,
        };
      });
      await apiFetch('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          grossAmount: computedGrossTotal,
          discountAmount: computedDiscountTotal,
          amountToPay: computedNetTotal,
          advancePaymentMethod,
          advanceReferenceNumber: advanceReference,
          rooms: preparedRooms,
          vendorId: form.source === 'vendor' ? form.vendorId : undefined,
          checkInAt: new Date(form.checkInAt).toISOString(),
          checkOutAt: new Date(form.checkOutAt).toISOString(),
        }),
      });
      setCreateOpen(false);
      setPageView('bookings');
      showToast({ type: 'success', title: 'Booking created', description: 'Advance reservation has been saved.' });
      await loadBookings();
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to reach server. Please ensure backend is running on port 5000.';
      setCreateError(msg);
      showToast({ type: 'error', title: 'Booking failed', description: msg });
    } finally {
      setSaving(false);
    }
  };

  const openFolio = async (booking: Booking, initialTab: 'rooms' | 'guests' | 'payments' = 'rooms') => {
    setFolioBooking(booking);
    setFolioTab(initialTab);
    setEditingFolioRoomId(null);
    setFolioRoomsMap({});
    setCollectPayAmount('');
    setCollectPayRef('');
    setFolioLoading(true);
    try {
      const [data, avail] = await Promise.all([
        apiFetch<any>(`/accounting/booking/${booking._id}`),
        apiFetch<Room[]>(
          `/bookings/availability?checkInAt=${encodeURIComponent(booking.checkInAt)}&checkOutAt=${encodeURIComponent(booking.checkOutAt)}`
        ).catch(() => [] as Room[]),
      ]);
      setFolio(data);
      setFolioAvailRooms(avail);
    } catch (err) {
      showToast({ type: 'error', title: 'Could not load guest details', description: err instanceof ApiClientError ? err.message : undefined });
    } finally { setFolioLoading(false); }
  };

  const assignRoomInFolio = async (bookingRoomId: string) => {
    if (!folio?.booking?._id) return;
    const roomId = folioRoomsMap[bookingRoomId];
    if (!roomId) {
      showToast({ type: 'error', title: 'Select an available room first' });
      return;
    }
    setAllocatingRoomId(bookingRoomId);
    try {
      await apiFetch(`/bookings/${folio.booking._id}/rooms/${bookingRoomId}/allocate`, {
        method: 'POST',
        body: JSON.stringify({ roomId }),
      });
      showToast({ type: 'success', title: 'Room assigned' });
      await Promise.all([openFolio(folio.booking, 'rooms'), loadBookings()]);
    } catch (err) {
      showToast({ type: 'error', title: 'Room assignment failed', description: err instanceof ApiClientError ? err.message : 'Server error' });
    } finally {
      setAllocatingRoomId(null);
    }
  };

  const directCheckInRoom = async (booking: Booking, bookingRoomId: string) => {
    setCheckingInRoomId(bookingRoomId);
    try {
      await apiFetch(`/bookings/${booking._id}/rooms/${bookingRoomId}/check-in`, {
        method: 'POST',
        body: JSON.stringify({ amountReceived: 0, paymentMethod: 'cash', paymentReference: '' }),
      });
      showToast({ type: 'success', title: 'Checked in successfully', description: 'Room is now occupied and stay started.' });
      await Promise.all([openFolio(booking, 'rooms'), loadBookings(), loadGuests()]);
    } catch (err) {
      showToast({ type: 'error', title: 'Check-in failed', description: err instanceof ApiClientError ? err.message : 'Server error' });
    } finally {
      setCheckingInRoomId(null);
    }
  };

  const confirmCancelBookingRoom = async () => {
    if (!cancelRoomTarget) return;
    setCancellingRoom(true);
    try {
      await apiFetch(`/bookings/${cancelRoomTarget.booking._id}/rooms/${cancelRoomTarget.roomId}/cancel`, {
        method: 'POST',
      });
      showToast({
        type: 'success',
        title: `${cancelRoomTarget.label} cancelled`,
        description: 'Physical room released & booking bill updated.',
      });
      const targetBooking = cancelRoomTarget.booking;
      setCancelRoomTarget(null);
      await Promise.all([openFolio(targetBooking, 'rooms'), loadBookings()]);
    } catch (err) {
      showToast({ type: 'error', title: 'Could not cancel room', description: err instanceof ApiClientError ? err.message : 'Server error' });
    } finally {
      setCancellingRoom(false);
    }
  };

  const startEditFolioRoomGuests = (room: any, roomIndex: number) => {
    const currentList = getRoomIdDocs(room, roomIndex, folio?.booking);
    setFolioRoomGuests(
      currentList.length > 0
        ? currentList.map((g) => ({
            name: g.name || '',
            phone: g.phone || '',
            address: '',
            idType: (g.idType as GuestInput['idType']) || '',
            idNumber: g.idNumber || '',
            idDocumentUrl: g.idDocumentUrl || '',
          }))
        : [emptyGuest()]
    );
    setEditingFolioRoomId(room._id);
  };

  const uploadFolioRoomGuestId = async (guestIdx: number, file: File) => {
    setFolioUploadIdx(guestIdx);
    const body = new FormData();
    body.append('photoId', file);
    try {
      const uploaded = await apiFetch<{ url: string }>('/guests/photo-id', { method: 'POST', body });
      setFolioRoomGuests((prev) =>
        prev.map((g, i) => (i === guestIdx ? { ...g, idDocumentUrl: uploaded.url } : g))
      );
      showToast({ type: 'success', title: 'Guest ID uploaded' });
    } catch (err) {
      showToast({ type: 'error', title: 'Upload failed', description: err instanceof ApiClientError ? err.message : 'Server error' });
    } finally {
      setFolioUploadIdx(null);
    }
  };

  const uploadLeadGuestFolioId = async (file: File) => {
    if (!folio?.booking?._id) return;
    setLeadIdUploading(true);
    const body = new FormData();
    body.append('photoId', file);
    try {
      const uploaded = await apiFetch<{ url: string }>('/guests/photo-id', { method: 'POST', body });
      await apiFetch(`/bookings/${folio.booking._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ idDocumentUrl: uploaded.url }),
      });
      showToast({ type: 'success', title: 'Lead guest ID updated' });
      await openFolio(folio.booking, 'guests');
      await loadBookings();
    } catch (err) {
      showToast({ type: 'error', title: 'Lead ID update failed', description: err instanceof ApiClientError ? err.message : 'Server error' });
    } finally {
      setLeadIdUploading(false);
    }
  };

  const saveFolioRoomGuests = async (roomId: string) => {
    if (!folio?.booking?._id) return;
    const valid = folioRoomGuests.filter((g) => g.name.trim().length >= 2);
    if (valid.length === 0) {
      showToast({ type: 'error', title: 'Enter at least one guest name (min 2 chars)' });
      return;
    }
    setSavingRoomGuests(true);
    try {
      await apiFetch(`/bookings/${folio.booking._id}/rooms/${roomId}/guests`, {
        method: 'PATCH',
        body: JSON.stringify({ guests: valid }),
      });
      showToast({ type: 'success', title: 'Room guests & ID documents saved' });
      setEditingFolioRoomId(null);
      await Promise.all([openFolio(folio.booking, 'guests'), loadBookings(), loadGuests()]);
    } catch (err) {
      showToast({ type: 'error', title: 'Save failed', description: err instanceof ApiClientError ? err.message : 'Server error' });
    } finally {
      setSavingRoomGuests(false);
    }
  };

  const submitCollectPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folio?.booking?._id) return;
    const numericAmount = Number(collectPayAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      showToast({ type: 'error', title: 'Enter a valid payment amount greater than ₹0' });
      return;
    }
    setCollectingPay(true);
    try {
      await apiFetch('/accounting', {
        method: 'POST',
        body: JSON.stringify({
          bookingId: folio.booking._id,
          payerName: folio.booking.guestName || 'Guest',
          payerPhone: folio.booking.guestPhone || '',
          type: 'room_charge',
          direction: 'received',
          amount: numericAmount,
          paymentMethod: collectPayMethod,
          referenceNumber: collectPayRef,
        }),
      });
      showToast({ type: 'success', title: `₹${numericAmount.toLocaleString('en-IN')} payment recorded` });
      await Promise.all([openFolio(folio.booking, 'payments'), loadBookings()]);
    } catch (err) {
      showToast({ type: 'error', title: 'Payment failed', description: err instanceof ApiClientError ? err.message : 'Server error' });
    } finally {
      setCollectingPay(false);
    }
  };

  const submitRefundPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folio?.booking?._id) return;
    const numericAmount = Number(refundAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      showToast({ type: 'error', title: 'Enter a valid refund amount greater than ₹0' });
      return;
    }
    setRecordingRefund(true);
    try {
      await apiFetch('/accounting', {
        method: 'POST',
        body: JSON.stringify({
          bookingId: folio.booking._id,
          payerName: folio.booking.guestName || 'Guest',
          payerPhone: folio.booking.guestPhone || '',
          type: 'refund',
          direction: 'refund',
          amount: numericAmount,
          paymentMethod: refundMethod,
          referenceNumber: refundRef,
          notes: 'Refund recorded on booking folio',
        }),
      });
      setRefundAmount('');
      setRefundRef('');
      showToast({ type: 'success', title: `₹${numericAmount.toLocaleString('en-IN')} refund recorded` });
      await Promise.all([openFolio(folio.booking, 'payments'), loadBookings()]);
    } catch (err) {
      showToast({ type: 'error', title: 'Refund failed', description: err instanceof ApiClientError ? err.message : 'Server error' });
    } finally {
      setRecordingRefund(false);
    }
  };

  const addCharge = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!folio?.stays?.length) return;
    try {
      await apiFetch('/accounting/additional-charge', { method: 'POST', body: JSON.stringify({ stayId: chargeStayId || folio.stays[0]._id, description: chargeDescription, amount: chargeAmount }) });
      setChargeDescription(''); setChargeAmount(0);
      await openFolio(folioBooking!, 'payments');
      showToast({ type: 'success', title: 'Additional charge added' });
    } catch (err) { showToast({ type: 'error', title: 'Could not add charge', description: err instanceof ApiClientError ? err.message : undefined }); }
  };

  const confirmCancel = async () => {
    if (!cancelBooking) return;
    setCancelLoading(true);
    try {
      await apiFetch(`/bookings/${cancelBooking._id}/cancel`, { method: 'POST', body: JSON.stringify({ reason: '' }) });
      showToast({ type: 'success', title: 'Booking cancelled' });
      setCancelBooking(null);
      await loadBookings();
    } catch (err) {
      showToast({ type: 'error', title: 'Cancellation failed', description: err instanceof ApiClientError ? err.message : 'Server error' });
    } finally {
      setCancelLoading(false);
    }
  };

  const filtered = bookings.filter((booking) => {
    if (statusFilter && booking.status !== statusFilter) return false;
    if (!search) return true;
    const vendorName = typeof booking.vendorId === 'object' ? booking.vendorId?.name : '';
    const haystack = `${booking.bookingNumber} ${booking.guestName} ${booking.guestPhone || ''} ${vendorName || ''}`.toLowerCase();
    return haystack.includes(search.toLowerCase());
  });

  const statusClass: Record<Booking['status'], string> = {
    tentative: 'bg-amber-100 text-amber-800', confirmed: 'bg-blue-100 text-blue-800',
    checked_in: 'bg-emerald-100 text-emerald-800', cancelled: 'bg-red-100 text-red-800', no_show: 'bg-gray-200 text-gray-700',
  };

  return (
    <div className="space-y-5 bg-[var(--pms-bg)] -m-4 sm:-m-6 p-4 sm:p-6 min-h-[calc(100vh-4rem)]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--pms-text)]">Guest Register & Bookings</h1>
          <p className="mt-1 text-xs text-[var(--pms-text-muted)]">Guest stays, room assignments, arrival/departure records and reservations</p>
        </div>
        {canWrite && (
          <button type="button" onClick={openCreate} className="flex h-10 items-center gap-2 rounded-lg bg-[var(--pms-navy)] px-4 text-sm font-semibold text-white">
            <Plus className="h-4 w-4" /> Advance Booking
          </button>
        )}
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={() => setPageView('guests')} className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold ${pageView === 'guests' ? 'bg-[var(--pms-navy)] text-white' : 'border border-[var(--pms-border)] bg-[var(--pms-card)]'}`}><Users className="h-4 w-4" /> Guests & Stays</button>
        <button type="button" onClick={() => setPageView('bookings')} className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold ${pageView === 'bookings' ? 'bg-[var(--pms-navy)] text-white' : 'border border-[var(--pms-border)] bg-[var(--pms-card)]'}`}><ClipboardList className="h-4 w-4" /> Advance Bookings</button>
      </div>

      <div className="flex flex-wrap gap-2 rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)] p-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--pms-text-muted)]" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search booking, guest or vendor" className="h-9 w-full rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] pl-9 pr-3 text-sm" />
        </div>
        {pageView === 'bookings' && <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-9 rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 text-sm">
          <option value="">All statuses</option><option value="tentative">Tentative</option><option value="confirmed">Confirmed</option>
          <option value="checked_in">Checked in</option><option value="cancelled">Cancelled</option><option value="no_show">No show</option>
        </select>}
      </div>

      {pageView === 'guests' ? (loading ? <TableSkeleton rows={7} /> : guestRecords.filter((guest) => !search || `${guest.name} ${guest.phone} ${guest.stays.map((stay: any) => stay.roomId?.roomNumber || '').join(' ')}`.toLowerCase().includes(search.toLowerCase())).length === 0 ? (
        <EmptyState title="No checked-in guest records yet" description="Guests appear here after check-in. Use Advance Booking for future reservations." />
      ) : <div className="overflow-x-auto rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)]"><table className="w-full text-left text-sm"><thead className="border-b border-[var(--pms-border)] text-xs uppercase text-[var(--pms-text-muted)]"><tr><th className="px-4 py-3">Guest</th><th className="px-4 py-3">Room</th><th className="px-4 py-3">Check-in</th><th className="px-4 py-3">Check-out</th><th className="px-4 py-3">Stay</th><th className="px-4 py-3 text-right">Details</th></tr></thead><tbody>{guestRecords.filter((guest) => !search || `${guest.name} ${guest.phone} ${guest.stays.map((stay: any) => stay.roomId?.roomNumber || '').join(' ')}`.toLowerCase().includes(search.toLowerCase())).map((guest) => { const latest = guest.stays[0]; const occupantStay = latest?.guests?.find((person: any) => person.guestId === guest._id || person.guestId?._id === guest._id); return <tr key={guest._id} className="border-b border-[var(--pms-border)] last:border-0"><td className="px-4 py-3"><div className="font-semibold">{guest.name}</div><div className="text-xs text-[var(--pms-text-muted)]">{guest.phone || 'No mobile'}</div></td><td className="px-4 py-3">{latest?.roomId ? `Room ${latest.roomId.roomNumber} · ${latest.roomId.type}` : '—'}</td><td className="px-4 py-3">{latest ? new Date(latest.checkInAt).toLocaleString('en-IN') : '—'}</td><td className="px-4 py-3">{latest?.actualCheckOutAt ? new Date(latest.actualCheckOutAt).toLocaleString('en-IN') : latest?.expectedCheckOutAt ? `Expected ${new Date(latest.expectedCheckOutAt).toLocaleString('en-IN')}` : '—'}</td><td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${latest?.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-700'}`}>{latest?.status === 'active' ? 'Staying' : 'Checked out'}</span>{occupantStay && <div className="text-xs text-[var(--pms-text-muted)]">{occupantStay.idType || 'ID'} · {occupantStay.idNumber || 'not provided'}</div>}</td><td className="px-4 py-3 text-right"><button type="button" onClick={() => setSelectedGuest(guest)} className="rounded-md border border-[var(--pms-border)] px-3 py-1.5 text-xs font-semibold">Guest Details</button></td></tr>; })}</tbody></table></div>) : loading ? <TableSkeleton rows={7} /> : filtered.length === 0 ? (
        <EmptyState title="No bookings found" description="Create an advance booking or change your filters." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--pms-border)] text-xs uppercase text-[var(--pms-text-muted)]">
              <tr><th className="px-4 py-3">Booking</th><th className="px-4 py-3">Guest / Vendor</th><th className="px-4 py-3">Stay</th><th className="px-4 py-3">Rooms</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody>
              {filtered.map((booking) => (
                <tr key={booking._id} className="border-b border-[var(--pms-border)] last:border-0">
                  <td className="px-4 py-3"><div className="font-semibold">{booking.bookingNumber}</div><div className="text-xs text-[var(--pms-text-muted)]">₹{booking.advanceAmount?.toLocaleString('en-IN') || 0} advance</div></td>
                  <td className="px-4 py-3"><div className="font-medium">{booking.guestName}</div><div className="text-xs text-[var(--pms-text-muted)]">{typeof booking.vendorId === 'object' ? booking.vendorId?.name : booking.source === 'vendor' ? 'Vendor booking' : 'Direct booking'}</div></td>
                  <td className="px-4 py-3"><div className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> {new Date(booking.checkInAt).toLocaleDateString('en-IN')} – {new Date(booking.checkOutAt).toLocaleDateString('en-IN')}</div></td>
                  <td className="px-4 py-3">
                    <div className="space-y-1">
                      {booking.rooms.map((room, rIdx) => {
                        const docs = getRoomIdDocs(room, rIdx, booking);
                        const docCount = docs.filter((d) => Boolean(d.idDocumentUrl)).length;
                        return (
                          <div key={room._id} className="text-xs">
                            <BedDouble className="mr-1 inline h-3 w-3" />
                            <span className="font-medium">
                              {typeof room.roomId === 'object' && room.roomId ? `Room ${room.roomId.roomNumber}` : room.roomType}
                            </span>{' '}
                            <span className="text-[var(--pms-text-muted)]">· {room.status}</span>
                            <span className={`ml-1.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${docCount > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                              {docCount}/{Math.max(1, docs.length)} ID
                            </span>
                            {docs.length > 0 && (
                              <div className="pl-4 text-[11px] text-[var(--pms-text-muted)]">
                                {docs.map((d) => d.name).join(', ')}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${statusClass[booking.status]}`}>{booking.status.replace('_', ' ')}</span></td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => void openFolio(booking, 'rooms')} className="inline-flex items-center gap-1 rounded-md border border-[var(--pms-border)] px-2.5 py-1 text-xs font-semibold hover:bg-[var(--pms-bg)]"><Eye className="h-3.5 w-3.5" /> Manage</button>
                    {canWrite && !['cancelled', 'checked_in', 'no_show'].includes(booking.status) && (
                      <div className="flex justify-end gap-2">
                        {booking.rooms.some((room) => room.status === 'pending') && (
                          <button type="button" onClick={() => void openFolio(booking, 'rooms')} className="rounded-md border border-[var(--pms-border)] px-2.5 py-1 text-xs font-semibold hover:bg-[var(--pms-bg)]">Assign Room</button>
                        )}
                        {booking.rooms.some((room) => room.status === 'allocated') && (
                          <button type="button" onClick={() => void openFolio(booking, 'rooms')} className="rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800">Check In</button>
                        )}
                        <button type="button" onClick={() => setCancelBooking(booking)} className="rounded-md px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50">Cancel</button>
                      </div>
                    )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Advance Booking" subtitle="Direct or vendor booking with multiple rooms" maxWidth="max-w-3xl">
        <form onSubmit={submitCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Booking Source</label><select value={form.source} onChange={(event) => setForm({ ...form, source: event.target.value as 'direct' | 'vendor' })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm"><option value="direct">Direct / Walk-in</option><option value="vendor">Vendor / Travel Agency</option></select></div>
            {form.source === 'vendor' && <div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Vendor *</label><select required value={form.vendorId} onChange={(event) => setForm({ ...form, vendorId: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm"><option value="">Select vendor</option>{vendors.map((vendor) => <option key={vendor._id} value={vendor._id}>{vendor.name} ({vendor.code})</option>)}</select></div>}
            {form.source === 'vendor' && <div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Vendor Reference</label><input value={form.vendorReference} onChange={(event) => setForm({ ...form, vendorReference: event.target.value })} placeholder="Agency booking ID" className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div>}
          </div>
          <div className="grid gap-3 sm:grid-cols-3"><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Guest Name *</label><input required value={form.guestName} onChange={(event) => setForm({ ...form, guestName: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Guest Mobile</label><input value={form.guestPhone} onChange={(event) => setForm({ ...form, guestPhone: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Guests</label><input type="number" min={1} value={form.guestCount} onChange={(event) => setForm({ ...form, guestCount: Number(event.target.value) })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div></div>
          <div className="rounded-xl border border-[var(--pms-border)] p-3">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">Rooms & Guest IDs (per room)</h3>
                <p className="text-xs text-[var(--pms-text-muted)]">Add guests and IDs per room now, or collect missing room guest IDs later at Check-In.</p>
              </div>
              <button type="button" onClick={() => setForm((current) => ({ ...current, rooms: [...current.rooms, emptyBookingRoom()] }))} className="rounded-md border px-3 py-1.5 text-xs font-semibold">+ Add room</button>
            </div>
            <div className="space-y-4">
              {form.rooms.map((room, roomIndex) => (
                <div key={roomIndex} className="rounded-lg bg-[var(--pms-bg)] p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-semibold">Room {roomIndex + 1}</div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyLeadGuestToRoom(roomIndex)}
                        className="rounded border border-[var(--pms-border)] bg-[var(--pms-card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--pms-navy)] hover:bg-[var(--pms-bg)]"
                      >
                        Copy Lead Guest
                      </button>
                      {form.rooms.length > 1 && <button type="button" onClick={() => setForm((current) => ({ ...current, rooms: current.rooms.filter((_, index) => index !== roomIndex) }))} aria-label="Remove room" className="rounded p-1 text-red-700"><Trash2 className="h-4 w-4" /></button>}
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold">Room category</label>
                      <select value={room.roomType} onChange={event => updateRoomInput(roomIndex, { roomType: event.target.value as BookingRoomInput['roomType'] })} className="mt-1 h-9 w-full rounded border px-2 text-sm">{roomTypes.map(type => <option key={type}>{type}</option>)}</select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold">Occupants in room</label>
                      <div className="mt-1 flex gap-2">
                        <input type="number" min={1} max={10} value={room.guests.length} onChange={event => { const count = Math.min(10, Math.max(1, Number(event.target.value))); updateRoomInput(roomIndex, { guests: Array.from({ length: count }, (_, index) => room.guests[index] || emptyGuest()), guestCount: count }); }} className="h-9 w-full rounded border px-2 text-sm" />
                        <button type="button" disabled={room.guests.length >= 10} onClick={() => updateRoomInput(roomIndex, { guests: [...room.guests, emptyGuest()], guestCount: room.guests.length + 1 })} className="whitespace-nowrap rounded border px-2 text-xs disabled:opacity-50">+ Person</button>
                      </div>
                    </div>
                  </div>
                  {room.guests.map((guest, guestIndex) => (
                    <div key={guestIndex} className="mt-3 rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] p-3">
                      <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase">
                        <span>Room {roomIndex + 1} · Guest {guestIndex + 1}</span>
                        {guest.idDocumentUrl && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold normal-case">
                            <CheckCircle2 className="h-3.5 w-3.5" /> ID uploaded
                          </span>
                        )}
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input value={guest.name} onChange={event => { const guests = room.guests.map((item, index) => index === guestIndex ? { ...item, name: event.target.value } : item); updateRoomInput(roomIndex, { guests, guestName: guests[0]?.name || '' }); }} placeholder={roomIndex === 0 && guestIndex === 0 ? 'Guest name (defaults to Lead Guest)' : 'Guest full name (optional at booking)'} className="h-9 rounded border px-2 text-sm" />
                        <input value={guest.phone} onChange={event => { const guests = room.guests.map((item, index) => index === guestIndex ? { ...item, phone: event.target.value } : item); updateRoomInput(roomIndex, { guests, guestPhone: guests[0]?.phone || '' }); }} placeholder="Mobile" className="h-9 rounded border px-2 text-sm" />
                        <input value={guest.address} onChange={event => { const guests = room.guests.map((item, index) => index === guestIndex ? { ...item, address: event.target.value } : item); updateRoomInput(roomIndex, { guests }); }} placeholder="Address" className="h-9 rounded border px-2 text-sm" />
                        <select value={guest.idType} onChange={event => { const guests = room.guests.map((item, index) => index === guestIndex ? { ...item, idType: event.target.value as GuestInput['idType'] } : item); updateRoomInput(roomIndex, { guests }); }} className="h-9 rounded border px-2 text-sm"><option value="">Select ID type</option><option value="aadhar">Aadhaar</option><option value="pan">PAN</option><option value="passport">Passport</option><option value="driving_license">Driving licence</option><option value="voter_id">Voter ID</option><option value="other">Other</option></select>
                        <input value={guest.idNumber} onChange={event => { const guests = room.guests.map((item, index) => index === guestIndex ? { ...item, idNumber: event.target.value } : item); updateRoomInput(roomIndex, { guests }); }} placeholder="ID number" className="h-9 rounded border px-2 text-sm" />
                        <div className="flex items-center gap-2">
                          <input type="file" accept="image/*,application/pdf" onChange={event => { const file = event.target.files?.[0]; if (file) void uploadRoomPhotoId(roomIndex, guestIndex, file); }} className="block w-full text-xs" />
                          {roomUploadingKey === `${roomIndex}-${guestIndex}` && <span className="text-[11px] text-blue-700 shrink-0">Uploading...</span>}
                          {guest.idDocumentUrl && <a href={resolveMediaUrl(guest.idDocumentUrl)} target="_blank" rel="noreferrer" className="shrink-0 text-xs font-semibold text-blue-700 hover:underline">View</a>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2"><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Check-in *</label><input type="datetime-local" required value={form.checkInAt} onChange={(event) => setForm({ ...form, checkInAt: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Check-out *</label><input type="datetime-local" required value={form.checkOutAt} onChange={(event) => setForm({ ...form, checkOutAt: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Guest Address</label><textarea rows={2} value={form.guestAddress} onChange={(event) => setForm({ ...form, guestAddress: event.target.value })} className="mt-1 w-full rounded-lg border border-[var(--pms-border)] px-3 py-2 text-sm" /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Photo ID Type</label><select value={form.idType} onChange={(event) => setForm({ ...form, idType: event.target.value as typeof form.idType })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm"><option value="">Select ID</option><option value="aadhar">Aadhar</option><option value="pan">PAN</option><option value="passport">Passport</option><option value="driving_license">Driving License</option><option value="voter_id">Voter ID</option><option value="other">Other</option></select></div>
              <div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Photo ID Number</label><input value={form.idNumber} onChange={(event) => setForm({ ...form, idNumber: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div>
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Lead Guest ID Document</label>
            <input type="file" accept="image/*,application/pdf" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadPhotoId(file); }} className="mt-1 block w-full rounded-lg border border-[var(--pms-border)] px-3 py-2 text-sm" />
            {idUploading && <p className="mt-1 text-xs text-blue-700">Uploading photo ID...</p>}
            {form.idDocumentUrl && <a href={form.idDocumentUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-semibold text-blue-700">View uploaded Photo ID</a>}
          </div>
          <div className="rounded-xl border border-[var(--pms-border)] bg-[var(--pms-bg)] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">Room-wise Charges &amp; Discount</h3>
                <p className="text-xs text-[var(--pms-text-muted)]">
                  Base rates are taken automatically from room categories for {stayNights} night(s). Enter discount per room below.
                </p>
              </div>
              <span className="rounded bg-[var(--pms-card)] px-2.5 py-1 text-xs font-semibold text-[var(--pms-navy)]">
                {form.rooms.length} Room{form.rooms.length > 1 ? 's' : ''} · {stayNights} Night{stayNights > 1 ? 's' : ''}
              </span>
            </div>

            <div className="space-y-2">
              {roomPricingBreakdown.map((item) => (
                <div key={item.idx} className="grid items-center gap-2 rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] p-2.5 sm:grid-cols-[1.4fr_1fr_1fr_1fr]">
                  <div>
                    <p className="text-xs font-bold text-[var(--pms-navy)]">Room {item.idx + 1} · {item.roomType}</p>
                    <p className="text-[11px] text-[var(--pms-text-muted)] tabular-nums">
                      ₹{item.ratePerNight.toLocaleString('en-IN')}/night × {stayNights} night{stayNights > 1 ? 's' : ''}
                    </p>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold uppercase text-[var(--pms-text-muted)]">Room Gross</span>
                    <span className="text-sm font-semibold tabular-nums">₹{item.roomGross.toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold uppercase text-[var(--pms-text-muted)]">Room Discount (₹)</label>
                    <input
                      type="number"
                      min={0}
                      max={item.roomGross}
                      value={form.rooms[item.idx]?.discountAmount || 0}
                      onChange={(event) => {
                        const rawVal = Math.max(0, Number(event.target.value) || 0);
                        const capped = Math.min(rawVal, item.roomGross);
                        updateRoomInput(item.idx, { discountAmount: capped });
                      }}
                      className="mt-0.5 h-8 w-full rounded border border-[var(--pms-border)] px-2 text-xs tabular-nums"
                    />
                  </div>
                  <div className="sm:text-right">
                    <span className="block text-[10px] font-semibold uppercase text-[var(--pms-text-muted)]">Room Total</span>
                    <span className="text-sm font-bold text-[var(--pms-navy)] tabular-nums">₹{item.roomNet.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-3 border-t border-[var(--pms-border)] pt-3 sm:grid-cols-3">
              <div>
                <label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Total Gross Amount</label>
                <input readOnly value={`₹${computedGrossTotal.toLocaleString('en-IN')}`} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 text-sm font-semibold tabular-nums" />
              </div>
              <div>
                <label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Total Discount</label>
                <input readOnly value={`-₹${computedDiscountTotal.toLocaleString('en-IN')}`} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3 text-sm font-semibold text-red-700 tabular-nums" />
              </div>
              <div>
                <label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Total Amount to Pay</label>
                <input readOnly value={`₹${computedNetTotal.toLocaleString('en-IN')}`} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-navy)]/30 bg-[var(--pms-card)] px-3 text-sm font-bold text-[var(--pms-navy)] tabular-nums" />
              </div>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3"><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Advance Received</label><input type="number" min={0} value={form.advanceAmount} onChange={(event) => setForm({ ...form, advanceAmount: Number(event.target.value) })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Advance Method</label><select value={advancePaymentMethod} onChange={event => setAdvancePaymentMethod(event.target.value as PaymentMethod)} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm"><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank Transfer</option><option value="online">Online</option><option value="other">Other</option></select></div><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Reference / UPI ID</label><input value={advanceReference} onChange={event => setAdvanceReference(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div><p className="text-xs text-[var(--pms-text-muted)] sm:col-span-3">The advance creates a receipt in Accounting. Room estimate: {stayNights} night(s), starting at the lowest rate for each selected category.</p></div>
          <div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Notes</label><textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} rows={2} className="mt-1 w-full rounded-lg border border-[var(--pms-border)] px-3 py-2 text-sm" /></div>
          {createError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {createError}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg border border-[var(--pms-border)] px-4 py-2 text-sm">Cancel</button><button type="submit" disabled={saving} className="rounded-lg bg-[var(--pms-navy)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving...' : 'Create Booking'}</button></div>
        </form>
      </Modal>

      <Modal open={Boolean(folioBooking)} onClose={() => { setFolioBooking(null); setFolio(null); setEditingFolioRoomId(null); }} title="Booking & Guest Folio" subtitle={folioBooking ? `${folioBooking.guestName} · ${folioBooking.bookingNumber}` : ''} maxWidth="max-w-4xl">
        {folioLoading ? <TableSkeleton rows={4} /> : folio && <div className="space-y-4">
          {/* Compact Top Summary Strip */}
          <div className="grid gap-2 sm:grid-cols-5">
            {[['Room charges', folio.summary.roomCharges], ['Discount', folio.summary.discount], ['Extra charges', folio.summary.additionalCharges], ['Received', folio.summary.paidAmount], ['Balance due', folio.summary.balanceDue]].map(([label, amount]: any) => (
              <div key={label} className="rounded-lg bg-[var(--pms-bg)] p-2.5">
                <div className="text-[11px] text-[var(--pms-text-muted)]">{label}</div>
                <div className={`text-base font-bold tabular-nums ${label === 'Balance due' && Number(amount) > 0 ? 'text-amber-800' : ''}`}>₹{Number(amount).toLocaleString('en-IN')}</div>
              </div>
            ))}
          </div>

          {/* Clean 3-Tab Navigation */}
          <div className="flex flex-wrap gap-1.5 border-b border-[var(--pms-border)] pb-2.5">
            <button
              type="button"
              onClick={() => setFolioTab('rooms')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${folioTab === 'rooms' ? 'bg-[var(--pms-navy)] text-white' : 'bg-[var(--pms-bg)] text-[var(--pms-text)] hover:bg-mutedSurface'}`}
            >
              1. Rooms &amp; Check-In ({folio.booking.rooms.length})
            </button>
            <button
              type="button"
              onClick={() => setFolioTab('guests')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${folioTab === 'guests' ? 'bg-[var(--pms-navy)] text-white' : 'bg-[var(--pms-bg)] text-[var(--pms-text)] hover:bg-mutedSurface'}`}
            >
              2. Guests &amp; IDs
            </button>
            <button
              type="button"
              onClick={() => setFolioTab('payments')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${folioTab === 'payments' ? 'bg-[var(--pms-navy)] text-white' : 'bg-[var(--pms-bg)] text-[var(--pms-text)] hover:bg-mutedSurface'}`}
            >
              3. Payments &amp; Bill {folio.summary.balanceDue > 0 ? `(Due ₹${folio.summary.balanceDue.toLocaleString('en-IN')})` : (folio.summary.refundableAmount || 0) > 0 ? `(Refund ₹${folio.summary.refundableAmount.toLocaleString('en-IN')})` : '(Paid)'}
            </button>
          </div>

          {/* TAB 1: Rooms & Direct Check-In */}
          {folioTab === 'rooms' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--pms-border)] bg-[var(--pms-bg)] px-3.5 py-2.5 text-xs">
                <div>
                  <span className="font-semibold">{folio.booking.guestName}</span>
                  <span className="mx-2 text-[var(--pms-text-muted)]">·</span>
                  <span>{new Date(folio.booking.checkInAt).toLocaleString('en-IN')} → {new Date(folio.booking.checkOutAt).toLocaleString('en-IN')}</span>
                </div>
                <span className="rounded bg-[var(--pms-card)] px-2 py-0.5 font-semibold capitalize">
                  {folio.booking.status.replace('_', ' ')}
                </span>
              </div>

              {folio.booking.rooms.map((room: any, idx: number) => {
                const roomGuests = getRoomIdDocs(room, idx, folio.booking);
                const docCount = roomGuests.filter((g) => Boolean(g.idDocumentUrl)).length;
                const matchingRooms = folioAvailRooms.filter((r) => r.type === room.roomType);
                return (
                  <div key={room._id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] p-3.5">
                    <div className="space-y-1 min-w-[200px]">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[var(--pms-navy)]">
                          {room.roomId?.roomNumber ? `Room ${room.roomId.roomNumber} · ${room.roomType}` : `Room ${idx + 1} · ${room.roomType}`}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${room.status === 'checked_in' ? 'bg-emerald-100 text-emerald-800' : room.status === 'allocated' ? 'bg-blue-100 text-blue-800' : room.status === 'cancelled' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>
                          {room.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--pms-text-muted)]">
                        Guests: {roomGuests.map((g) => g.name).join(', ') || folio.booking.guestName} ·{' '}
                        <button type="button" onClick={() => setFolioTab('guests')} className="font-semibold text-blue-700 hover:underline">
                          {docCount} ID{docCount === 1 ? '' : 's'} uploaded (View / Edit)
                        </button>
                      </p>
                      {(room.ratePerNight > 0 || (room.discountAmount || 0) > 0) && (
                        <p className="text-[11px] text-[var(--pms-text-muted)] tabular-nums">
                          Rate: ₹{(room.ratePerNight || 0).toLocaleString('en-IN')}/night
                          {(room.discountAmount || 0) > 0 ? ` · Discount: -₹${room.discountAmount.toLocaleString('en-IN')}` : ''}
                          {room.amountToPay > 0 ? ` · Room Total: ₹${room.amountToPay.toLocaleString('en-IN')}` : ''}
                        </p>
                      )}
                    </div>

                    {canWrite && folio.booking.status !== 'cancelled' && (
                      <div className="flex flex-wrap items-center gap-2">
                        {room.status === 'pending' && (
                          <>
                            <select
                              value={folioRoomsMap[room._id] || ''}
                              onChange={(e) => setFolioRoomsMap((prev) => ({ ...prev, [room._id]: e.target.value }))}
                              className="h-9 rounded-lg border border-[var(--pms-border)] bg-[var(--pms-bg)] px-2.5 text-xs"
                            >
                              <option value="">Select {room.roomType} room</option>
                              {matchingRooms.map((availRoom) => (
                                <option key={availRoom._id} value={availRoom._id}>
                                  Room {availRoom.roomNumber} · Floor {availRoom.floor} · ₹{availRoom.ratePerNight}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={!folioRoomsMap[room._id] || allocatingRoomId === room._id}
                              onClick={() => void assignRoomInFolio(room._id)}
                              className="h-9 rounded-lg bg-[var(--pms-navy)] px-3 text-xs font-semibold text-white disabled:opacity-50"
                            >
                              {allocatingRoomId === room._id ? 'Assigning...' : 'Assign Room'}
                            </button>
                          </>
                        )}
                        {room.status === 'allocated' && (
                          <button
                            type="button"
                            disabled={checkingInRoomId === room._id}
                            onClick={() => void directCheckInRoom(folio.booking, room._id)}
                            className="h-9 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                          >
                            {checkingInRoomId === room._id ? 'Checking In...' : `Check In ${room.roomId?.roomNumber ? `Room ${room.roomId.roomNumber}` : ''}`}
                          </button>
                        )}
                        {(room.status === 'pending' || room.status === 'allocated') && (
                          <button
                            type="button"
                            onClick={() =>
                              setCancelRoomTarget({
                                booking: folio.booking,
                                roomId: room._id,
                                label: room.roomId?.roomNumber ? `Room ${room.roomId.roomNumber} (${room.roomType})` : `Room ${idx + 1} (${room.roomType})`,
                              })
                            }
                            className="h-9 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                          >
                            Cancel / No-Show
                          </button>
                        )}
                        {room.status === 'checked_in' && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-4 w-4" /> Active Stay
                          </span>
                        )}
                        {room.status === 'cancelled' && (
                          <span className="text-xs font-semibold text-red-700">
                            Cancelled / Released
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {folio.summary.balanceDue > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <span>Pending booking balance: <strong>₹{folio.summary.balanceDue.toLocaleString('en-IN')}</strong> (optional at check-in, required before final checkout)</span>
                  <button type="button" onClick={() => setFolioTab('payments')} className="font-semibold text-[var(--pms-navy)] underline">
                    Collect Payment →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Guests & Identity Documents */}
          {folioTab === 'guests' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-[var(--pms-border)] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Lead Guest (Booking Holder)</div>
                  <div className="font-semibold">{folio.booking.guestName}</div>
                  <div className="text-xs text-[var(--pms-text-muted)]">
                    {folio.booking.guestPhone || 'No mobile'} · {folio.booking.guestAddress || 'No address'}
                    {(folio.booking.idType || folio.booking.idNumber) ? ` · ${folio.booking.idType?.toUpperCase() || 'ID'} ${folio.booking.idNumber || ''}` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {folio.booking.idDocumentUrl ? (
                    <a
                      className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                      href={resolveMediaUrl(folio.booking.idDocumentUrl)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      View Lead ID
                    </a>
                  ) : (
                    <span className="text-xs text-amber-700">No Lead ID</span>
                  )}
                  {canWrite && folio.booking.status !== 'cancelled' && (
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--pms-border)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--pms-bg)]">
                      <Upload className="h-3 w-3" />
                      <span>{leadIdUploading ? 'Uploading...' : folio.booking.idDocumentUrl ? 'Replace ID' : 'Upload Lead ID'}</span>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) void uploadLeadGuestFolioId(f);
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {folio.booking.rooms.map((room: any, roomIndex: number) => {
                  const roomGuests = getRoomIdDocs(room, roomIndex, folio.booking);
                  const isEditingThisRoom = editingFolioRoomId === room._id;
                  return (
                    <div key={room._id} className="rounded-lg border border-[var(--pms-border)] bg-[var(--pms-bg)] p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 border-b border-[var(--pms-border)] pb-2">
                        <div>
                          <p className="text-xs font-bold uppercase text-[var(--pms-navy)]">
                            {room.roomId?.roomNumber ? `Room ${room.roomId.roomNumber} · ${room.roomType}` : `Room ${roomIndex + 1} · ${room.roomType}`}
                          </p>
                          <p className="text-[11px] text-[var(--pms-text-muted)] capitalize">
                            Status: {room.status.replace('_', ' ')}
                          </p>
                        </div>
                        {canWrite && folio.booking.status !== 'cancelled' && !isEditingThisRoom && (
                          <button
                            type="button"
                            onClick={() => startEditFolioRoomGuests(room, roomIndex)}
                            className="inline-flex items-center gap-1 rounded border border-[var(--pms-border)] bg-[var(--pms-card)] px-2.5 py-1 text-xs font-semibold hover:bg-mutedSurface"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            Edit / Add Guest &amp; ID
                          </button>
                        )}
                      </div>

                      {isEditingThisRoom ? (
                        <div className="space-y-2.5">
                          {folioRoomGuests.map((g, gIdx) => (
                            <div key={gIdx} className="rounded border border-[var(--pms-border)] bg-[var(--pms-card)] p-2.5 space-y-2">
                              <div className="flex items-center justify-between text-[11px] font-semibold uppercase">
                                <span>Guest {gIdx + 1}</span>
                                {folioRoomGuests.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => setFolioRoomGuests((prev) => prev.filter((_, i) => i !== gIdx))}
                                    className="text-red-700 hover:underline"
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                              <div className="grid gap-1.5 sm:grid-cols-2">
                                <input
                                  value={g.name}
                                  onChange={(e) =>
                                    setFolioRoomGuests((prev) =>
                                      prev.map((item, i) => (i === gIdx ? { ...item, name: e.target.value } : item))
                                    )
                                  }
                                  placeholder="Guest full name *"
                                  className="h-8 rounded border px-2 text-xs"
                                />
                                <input
                                  value={g.phone}
                                  onChange={(e) =>
                                    setFolioRoomGuests((prev) =>
                                      prev.map((item, i) => (i === gIdx ? { ...item, phone: e.target.value } : item))
                                    )
                                  }
                                  placeholder="Mobile"
                                  className="h-8 rounded border px-2 text-xs"
                                />
                                <select
                                  value={g.idType}
                                  onChange={(e) =>
                                    setFolioRoomGuests((prev) =>
                                      prev.map((item, i) =>
                                        i === gIdx ? { ...item, idType: e.target.value as GuestInput['idType'] } : item
                                      )
                                    )
                                  }
                                  className="h-8 rounded border px-2 text-xs"
                                >
                                  <option value="">ID type</option>
                                  <option value="aadhar">Aadhaar</option>
                                  <option value="pan">PAN</option>
                                  <option value="passport">Passport</option>
                                  <option value="driving_license">Driving Licence</option>
                                  <option value="voter_id">Voter ID</option>
                                  <option value="other">Other</option>
                                </select>
                                <input
                                  value={g.idNumber}
                                  onChange={(e) =>
                                    setFolioRoomGuests((prev) =>
                                      prev.map((item, i) => (i === gIdx ? { ...item, idNumber: e.target.value } : item))
                                    )
                                  }
                                  placeholder="ID number"
                                  className="h-8 rounded border px-2 text-xs"
                                />
                              </div>
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <input
                                  type="file"
                                  accept="image/*,application/pdf"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    e.target.value = '';
                                    if (f) void uploadFolioRoomGuestId(gIdx, f);
                                  }}
                                  className="text-xs"
                                />
                                {folioUploadIdx === gIdx && <span className="text-[11px] text-blue-700">Uploading...</span>}
                                {g.idDocumentUrl && (
                                  <a
                                    href={resolveMediaUrl(g.idDocumentUrl)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-xs font-semibold text-blue-700 hover:underline"
                                  >
                                    View uploaded ID
                                  </a>
                                )}
                              </div>
                            </div>
                          ))}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setFolioRoomGuests((prev) => [...prev, emptyGuest()])}
                              className="rounded border border-[var(--pms-border)] bg-[var(--pms-card)] px-2.5 py-1 text-xs font-semibold"
                            >
                              + Add Guest
                            </button>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingFolioRoomId(null)}
                                className="rounded border px-2.5 py-1 text-xs"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={savingRoomGuests}
                                onClick={() => void saveFolioRoomGuests(room._id)}
                                className="rounded bg-[var(--pms-navy)] px-3 py-1 text-xs font-semibold text-white disabled:opacity-60"
                              >
                                {savingRoomGuests ? 'Saving...' : 'Save Guests & IDs'}
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : roomGuests.length === 0 ? (
                        <p className="text-xs text-amber-800">
                          No guest &amp; ID assigned to this room yet. Click &ldquo;Edit / Add Guest &amp; ID&rdquo; to upload.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {roomGuests.map((guest, gIdx) => {
                            const docHref = resolveMediaUrl(guest.idDocumentUrl);
                            return (
                              <div key={gIdx} className="flex items-start gap-2.5 rounded border border-[var(--pms-border)] bg-[var(--pms-card)] p-2.5 text-xs">
                                {docHref ? (
                                  isImageUrl(docHref) ? (
                                    <a href={docHref} target="_blank" rel="noreferrer" className="shrink-0">
                                      <img src={docHref} alt={guest.name} className="h-12 w-12 rounded border object-cover" />
                                    </a>
                                  ) : (
                                    <a href={docHref} target="_blank" rel="noreferrer" className="flex h-12 w-12 shrink-0 items-center justify-center rounded border bg-blue-50 text-blue-700">
                                      <FileText className="h-5 w-5" />
                                    </a>
                                  )
                                ) : (
                                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-dashed text-[10px] text-amber-700">
                                    No ID
                                  </div>
                                )}
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <div className="font-semibold text-ink">{guest.name}</div>
                                  <div className="text-[var(--pms-text-muted)]">
                                    {guest.phone || 'No mobile'} · {(guest.idType || 'ID not set').toUpperCase()} {guest.idNumber ? `· ${guest.idNumber}` : ''}
                                  </div>
                                  {docHref ? (
                                    <a href={docHref} target="_blank" rel="noreferrer" className="inline-block font-semibold text-blue-700 hover:underline">
                                      Open ID Document
                                    </a>
                                  ) : (
                                    <span className="text-[11px] text-amber-700">ID document pending</span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: Payments & Extra Charges */}
          {folioTab === 'payments' && (
            <div className="space-y-4">
              <div>
                <h3 className="mb-2 text-sm font-semibold">Payment Receipts</h3>
                {folio.payments.length ? (
                  <div className="space-y-1.5">
                    {folio.payments.map((payment: any) => (
                      <div key={payment._id} className="flex justify-between rounded-lg border px-3 py-2 text-sm">
                        <span>{payment.type.replace('_', ' ')} · {payment.paymentMethod?.toUpperCase()} · {new Date(payment.paidAt).toLocaleDateString('en-IN')} · {payment.receiptNumber}</span>
                        <b className={payment.direction === 'refund' ? 'text-red-700' : 'text-emerald-700'}>{payment.direction === 'refund' ? '-' : '+'}₹{payment.amount.toLocaleString('en-IN')}</b>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[var(--pms-text-muted)]">No payments recorded yet.</p>
                )}

                {canWrite && folio.summary.balanceDue > 0 && folio.booking.status !== 'cancelled' && (
                  <form onSubmit={submitCollectPayment} className="mt-3 rounded-lg border border-[var(--pms-border)] bg-[var(--pms-bg)] p-3 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold flex items-center gap-1.5">
                        <CreditCard className="h-4 w-4 text-[var(--pms-navy)]" />
                        Record Payment (Due: ₹{folio.summary.balanceDue.toLocaleString('en-IN')})
                      </span>
                      <button
                        type="button"
                        onClick={() => setCollectPayAmount(String(folio.summary.balanceDue))}
                        className="rounded border border-[var(--pms-border)] bg-[var(--pms-card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--pms-navy)] hover:bg-mutedSurface"
                      >
                        Fill Full Due (₹{folio.summary.balanceDue.toLocaleString('en-IN')})
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        required
                        value={collectPayAmount}
                        onChange={(e) => setCollectPayAmount(e.target.value)}
                        placeholder={`Amount ₹`}
                        className="h-9 w-36 rounded-lg border bg-[var(--pms-card)] px-3 text-sm tabular-nums"
                      />
                      <select value={collectPayMethod} onChange={(e) => setCollectPayMethod(e.target.value as PaymentMethod)} className="h-9 rounded-lg border bg-[var(--pms-card)] px-2.5 text-sm">
                        <option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option><option value="online">Online</option>
                      </select>
                      <input value={collectPayRef} onChange={(e) => setCollectPayRef(e.target.value)} placeholder="Ref / UPI ID (optional)" className="h-9 flex-1 min-w-[140px] rounded-lg border bg-[var(--pms-card)] px-3 text-sm" />
                      <button type="submit" disabled={collectingPay} className="h-9 rounded-lg bg-[var(--pms-navy)] px-4 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60">
                        {collectingPay ? 'Saving...' : 'Collect Payment'}
                      </button>
                    </div>
                  </form>
                )}

                {canWrite && (folio.summary.refundableAmount || 0) > 0 && (
                  <form onSubmit={submitRefundPayment} className="mt-3 rounded-lg border border-blue-200 bg-blue-50/70 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-blue-900">
                      <span className="font-semibold">
                        Excess Paid / Refundable Balance: ₹{folio.summary.refundableAmount.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setRefundAmount(String(folio.summary.refundableAmount))}
                        className="rounded border border-blue-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-50"
                      >
                        Fill Full Refund (₹{folio.summary.refundableAmount.toLocaleString('en-IN')})
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        required
                        value={refundAmount}
                        onChange={(e) => setRefundAmount(e.target.value)}
                        placeholder="Refund ₹"
                        className="h-9 w-36 rounded-lg border bg-white px-3 text-sm tabular-nums"
                      />
                      <select value={refundMethod} onChange={(e) => setRefundMethod(e.target.value as PaymentMethod)} className="h-9 rounded-lg border bg-white px-2.5 text-sm">
                        <option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option><option value="online">Online</option>
                      </select>
                      <input value={refundRef} onChange={(e) => setRefundRef(e.target.value)} placeholder="Refund Ref / Note" className="h-9 flex-1 min-w-[140px] rounded-lg border bg-white px-3 text-sm" />
                      <button type="submit" disabled={recordingRefund} className="h-9 rounded-lg bg-red-700 px-4 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60">
                        {recordingRefund ? 'Saving...' : 'Record Refund'}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              <div>
                <h3 className="mb-2 text-sm font-semibold">Extra Charges</h3>
                {folio.additionalCharges.length === 0 ? (
                  <p className="text-xs text-[var(--pms-text-muted)]">No extra charges added.</p>
                ) : (
                  folio.additionalCharges.map((charge: any) => (
                    <div key={charge._id} className="flex justify-between border-b py-1.5 text-sm">
                      <span>{charge.roomNumber ? `Room ${charge.roomNumber} · ` : ''}{charge.description}</span>
                      <b>₹{charge.amount.toLocaleString('en-IN')}</b>
                    </div>
                  ))
                )}
                {folio.stays.length > 0 && canWrite && (
                  <form onSubmit={addCharge} className="mt-2.5 flex flex-wrap gap-2">
                    <select value={chargeStayId || folio.stays[0]._id} onChange={e => setChargeStayId(e.target.value)} className="h-9 rounded-lg border px-2 text-sm">
                      {folio.stays.map((stay: any) => <option key={stay._id} value={stay._id}>Room {stay.roomId?.roomNumber || 'stay'}</option>)}
                    </select>
                    <input required value={chargeDescription} onChange={e => setChargeDescription(e.target.value)} placeholder="Water bottle, food, etc." className="h-9 min-w-[180px] flex-1 rounded-lg border px-3 text-sm"/>
                    <input required type="number" min={1} value={chargeAmount || ''} onChange={e => setChargeAmount(Number(e.target.value))} placeholder="Amount ₹" className="h-9 w-28 rounded-lg border px-3 text-sm"/>
                    <button type="submit" className="h-9 rounded-lg bg-[var(--pms-navy)] px-3.5 text-xs font-semibold text-white">Add charge</button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>}
      </Modal>

      <Modal open={Boolean(selectedGuest)} onClose={() => setSelectedGuest(null)} title="Guest Stay History" subtitle={selectedGuest ? `${selectedGuest.name} · ${selectedGuest.phone || 'No mobile'}` : ''} maxWidth="max-w-3xl">
        {selectedGuest && <div className="space-y-4"><div className="rounded-lg border p-3"><div className="font-semibold">{selectedGuest.name}</div><div className="text-sm">{selectedGuest.phone || 'No mobile'} · {selectedGuest.address || 'No address'}</div>{selectedGuest.idType && <div className="text-sm">ID: {selectedGuest.idType} · {selectedGuest.idNumber || 'No number'}</div>}{selectedGuest.idDocumentUrl && <a href={resolveMediaUrl(selectedGuest.idDocumentUrl)} target="_blank" rel="noreferrer" className="text-sm text-blue-700">Open identity document</a>}</div>{selectedGuest.stays.length === 0 ? <p className="text-sm text-[var(--pms-text-muted)]">No stays on record.</p> : selectedGuest.stays.map((stay: any) => { const occupants = stay.guests?.length ? stay.guests : [{ name: stay.guestName, phone: stay.guestPhone, address: stay.guestAddress, idType: stay.idType, idNumber: stay.idNumber, idDocumentUrl: stay.idDocumentUrl }]; return <div key={stay._id} className="rounded-lg border p-3"><div className="flex flex-wrap justify-between gap-2"><div className="font-semibold">Room {stay.roomId?.roomNumber || '—'} · {stay.roomId?.type || ''}</div><span className="text-xs capitalize">{stay.status === 'active' ? 'Currently staying' : 'Checked out'}</span></div><div className="mt-1 text-sm">Check-in: {new Date(stay.checkInAt).toLocaleString('en-IN')}</div><div className="text-sm">Check-out: {stay.actualCheckOutAt ? new Date(stay.actualCheckOutAt).toLocaleString('en-IN') : `Expected ${new Date(stay.expectedCheckOutAt).toLocaleString('en-IN')}`}</div>{stay.bookingId && <div className="text-xs text-[var(--pms-text-muted)]">Booking {stay.bookingId.bookingNumber || ''} {stay.bookingId.source === 'vendor' ? '· Vendor group booking' : ''}</div>}<div className="mt-3 space-y-2">{occupants.map((occupant: any, index: number) => <div key={occupant._id || index} className="rounded bg-[var(--pms-bg)] p-2"><div className="font-medium">{occupant.name}</div><div className="text-xs">{occupant.phone || 'No mobile'} · {occupant.idType || 'ID not recorded'} {occupant.idNumber ? `· ${occupant.idNumber}` : ''}</div>{occupant.address && <div className="text-xs">{occupant.address}</div>}{occupant.idDocumentUrl && <a href={resolveMediaUrl(occupant.idDocumentUrl)} target="_blank" rel="noreferrer" className="text-xs text-blue-700">Open ID document</a>}</div>)}</div><div className="mt-3 border-t pt-2 text-sm"><b>Room charge:</b> ₹{stay.amountToPay.toLocaleString('en-IN')} · <b>Rate:</b> ₹{stay.roomRate.toLocaleString('en-IN')}/night</div>{stay.payments?.map((payment: any) => <div key={payment._id} className="flex justify-between text-xs"><span>{payment.receiptNumber} · {payment.paymentMethod} · {new Date(payment.paidAt).toLocaleDateString('en-IN')}</span><b>₹{payment.amount.toLocaleString('en-IN')}</b></div>)}</div>; })}</div>}
      </Modal>
      <ConfirmDialog open={Boolean(cancelBooking)} onClose={() => setCancelBooking(null)} onConfirm={confirmCancel} title="Cancel booking?" message={cancelBooking ? `${cancelBooking.bookingNumber} for ${cancelBooking.guestName} will be cancelled.` : ''} confirmLabel="Cancel Booking" destructive loading={cancelLoading} />
      <ConfirmDialog
        open={Boolean(cancelRoomTarget)}
        onClose={() => setCancelRoomTarget(null)}
        onConfirm={confirmCancelBookingRoom}
        title={`Cancel / Mark No-Show — ${cancelRoomTarget?.label || ''}?`}
        message="This room will be released back to Available for other guests and removed from this booking's room charges. If excess advance was already paid, you can issue a refund from the Payments & Bill tab."
        confirmLabel="Cancel Room & Release"
        destructive
        loading={cancellingRoom}
      />
    </div>
  );
}
