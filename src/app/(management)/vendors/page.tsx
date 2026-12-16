'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Eye, Users, CalendarDays, IndianRupee, BedDouble, FileText } from 'lucide-react';
import { apiFetch, ApiClientError, API_BASE } from '@/lib/api';
import { Booking, Vendor } from '@/lib/types';

function resolveMediaUrl(url?: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const origin = API_BASE.replace(/\/api\/?$/, '');
  return `${origin}${url.startsWith('/') ? url : `/${url}`}`;
}

interface VendorProfileResponse {
  vendor: Vendor;
  summary: {
    bookingCount: number;
    cancelledCount: number;
    totalRooms: number;
    totalGuests: number;
    totalRevenue: number;
    totalPaid: number;
    commissionEarned: number;
  };
  bookings: Booking[];
  guests: Array<{
    bookingId: string;
    bookingNumber: string;
    vendorReference: string;
    bookingStatus: string;
    roomStatus: string;
    roomLabel: string;
    checkInAt: string;
    checkOutAt: string;
    name: string;
    phone: string;
    idType: string;
    idNumber: string;
    idDocumentUrl: string;
  }>;
}
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton, EmptyState } from '@/components/ui/Feedback';

export default function VendorsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Vendor | null>(null);
  const [saving, setSaving] = useState(false);
  const [profileVendor, setProfileVendor] = useState<Vendor | null>(null);
  const [profileData, setProfileData] = useState<VendorProfileResponse | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileTab, setProfileTab] = useState<'bookings' | 'guests'>('bookings');
  const [guestSearch, setGuestSearch] = useState('');
  const [form, setForm] = useState({
    name: '', code: '', type: 'travel_agency' as Vendor['type'], contactPerson: '', phone: '', email: '',
    gstNumber: '', address: '', commissionPercent: 0, notes: '', isActive: true,
  });

  const isManager = user?.role === 'manager';
  const loadVendors = useCallback(async () => {
    try {
      setVendors(await apiFetch<Vendor[]>('/vendors'));
    } catch (err) {
      showToast({ type: 'error', title: 'Failed to load vendors', description: err instanceof ApiClientError ? err.message : undefined });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { loadVendors(); }, [loadVendors]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', code: '', type: 'travel_agency', contactPerson: '', phone: '', email: '', gstNumber: '', address: '', commissionPercent: 0, notes: '', isActive: true });
    setModalOpen(true);
  };

  const openEdit = (vendor: Vendor) => {
    setEditing(vendor);
    setForm({ name: vendor.name, code: vendor.code, type: vendor.type, contactPerson: vendor.contactPerson || '', phone: vendor.phone || '', email: vendor.email || '', gstNumber: vendor.gstNumber || '', address: vendor.address || '', commissionPercent: vendor.commissionPercent || 0, notes: vendor.notes || '', isActive: vendor.isActive });
    setModalOpen(true);
  };

  const openProfile = async (vendor: Vendor) => {
    setProfileVendor(vendor);
    setProfileData(null);
    setProfileTab('bookings');
    setGuestSearch('');
    setProfileLoading(true);
    try {
      const data = await apiFetch<VendorProfileResponse>(`/vendors/${vendor._id}/bookings`);
      setProfileData(data);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load vendor profile',
        description: err instanceof ApiClientError ? err.message : 'Server error',
      });
    } finally {
      setProfileLoading(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/vendors/${editing._id}`, { method: 'PATCH', body: JSON.stringify(form) });
        showToast({ type: 'success', title: 'Vendor updated' });
      } else {
        const payload = { ...form };
        if (!payload.code.trim()) delete (payload as Partial<typeof payload>).code;
        await apiFetch('/vendors', { method: 'POST', body: JSON.stringify(payload) });
        showToast({ type: 'success', title: 'Vendor added' });
      }
      setModalOpen(false);
      await loadVendors();
    } catch (err) {
      showToast({ type: 'error', title: 'Vendor save failed', description: err instanceof ApiClientError ? err.message : 'Server error' });
    } finally {
      setSaving(false);
    }
  };

  const filtered = vendors.filter((vendor) => `${vendor.name} ${vendor.code} ${vendor.phone || ''} ${vendor.contactPerson || ''}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-5 bg-[var(--pms-bg)] -m-4 sm:-m-6 p-4 sm:p-6 min-h-[calc(100vh-4rem)]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-xl font-bold text-[var(--pms-text)]">Vendors</h1><p className="mt-1 text-xs text-[var(--pms-text-muted)]">Travel agencies and booking partners</p></div>
        {isManager && <button type="button" onClick={openCreate} className="flex h-10 items-center gap-2 rounded-lg bg-[var(--pms-navy)] px-4 text-sm font-semibold text-white"><Plus className="h-4 w-4" /> Add Vendor</button>}
      </div>

      <div className="relative max-w-md"><Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--pms-text-muted)]" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search vendors" className="h-9 w-full rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] pl-9 pr-3 text-sm" /></div>

      {loading ? <TableSkeleton rows={6} /> : filtered.length === 0 ? <EmptyState title="No vendors found" /> : (
        <div className="overflow-x-auto rounded-xl border border-[var(--pms-border)] bg-[var(--pms-card)]">
          <table className="w-full text-left text-sm"><thead className="border-b border-[var(--pms-border)] text-xs uppercase text-[var(--pms-text-muted)]"><tr><th className="px-4 py-3">Vendor</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Bookings &amp; Guests</th><th className="px-4 py-3">Revenue &amp; Comm.</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
            <tbody>{filtered.map((vendor) => (
              <tr key={vendor._id} className="border-b border-[var(--pms-border)] last:border-0">
                <td className="px-4 py-3"><div className="font-semibold">{vendor.name}</div><div className="text-xs text-[var(--pms-text-muted)]">{vendor.code}</div></td>
                <td className="px-4 py-3 capitalize">{vendor.type.replace('_', ' ')}</td>
                <td className="px-4 py-3"><div>{vendor.contactPerson || '-'}</div><div className="text-xs text-[var(--pms-text-muted)]">{vendor.phone || vendor.email || '-'}</div></td>
                <td className="px-4 py-3">
                  <div className="font-semibold tabular-nums text-[var(--pms-navy)]">
                    {vendor.bookingCount || 0} booking{(vendor.bookingCount || 0) === 1 ? '' : 's'} · {vendor.totalRooms || 0} room{(vendor.totalRooms || 0) === 1 ? '' : 's'}
                  </div>
                  <div className="text-xs text-[var(--pms-text-muted)] tabular-nums">
                    {vendor.totalGuests || 0} guest{(vendor.totalGuests || 0) === 1 ? '' : 's'} brought
                  </div>
                </td>
                <td className="px-4 py-3 tabular-nums">
                  <div className="font-semibold">₹{(vendor.totalRevenue || 0).toLocaleString('en-IN')}</div>
                  <div className="text-xs text-[var(--pms-text-muted)]">
                    {vendor.commissionPercent || 0}% comm (₹{(vendor.commissionEarned || 0).toLocaleString('en-IN')})
                  </div>
                </td>
                <td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${vendor.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-700'}`}>{vendor.isActive ? 'Active' : 'Inactive'}</span></td>
                <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                  <button type="button" onClick={() => void openProfile(vendor)} className="inline-flex items-center gap-1 rounded-md border border-[var(--pms-border)] px-2.5 py-1 text-xs font-semibold text-[var(--pms-navy)] hover:bg-[var(--pms-bg)]">
                    <Eye className="h-3.5 w-3.5" />
                    Profile
                  </button>
                  {isManager && <button type="button" onClick={() => openEdit(vendor)} className="rounded-md border border-[var(--pms-border)] px-2.5 py-1 text-xs font-semibold">Edit</button>}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Vendor' : 'Add Vendor'} maxWidth="max-w-2xl">
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2"><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Vendor Name *</label><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Vendor Code</label><input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} placeholder="Auto-generated if blank" className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div></div>
          <div className="grid gap-3 sm:grid-cols-2"><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Type</label><select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value as Vendor['type'] })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm"><option value="travel_agency">Travel Agency</option><option value="ota">OTA</option><option value="corporate">Corporate</option><option value="event">Event</option><option value="other">Other</option></select></div><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Contact Person</label><input value={form.contactPerson} onChange={(event) => setForm({ ...form, contactPerson: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div></div>
          <div className="grid gap-3 sm:grid-cols-2"><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Phone</label><input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Email</label><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div></div>
          <div className="grid gap-3 sm:grid-cols-2"><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">GST Number</label><input value={form.gstNumber} onChange={(event) => setForm({ ...form, gstNumber: event.target.value.toUpperCase() })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div><div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Commission %</label><input type="number" min={0} max={100} value={form.commissionPercent} onChange={(event) => setForm({ ...form, commissionPercent: Number(event.target.value) })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div></div>
          <div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Address</label><input value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[var(--pms-border)] px-3 text-sm" /></div>
          <div><label className="text-xs font-semibold uppercase text-[var(--pms-text-muted)]">Notes</label><textarea rows={2} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} className="mt-1 w-full rounded-lg border border-[var(--pms-border)] px-3 py-2 text-sm" /></div>
          {editing && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} /> Active vendor</label>}
          <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-[var(--pms-border)] px-4 py-2 text-sm">Cancel</button><button type="submit" disabled={saving} className="rounded-lg bg-[var(--pms-navy)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Vendor'}</button></div>
        </form>
      </Modal>

      {/* Vendor Profile, Bookings & Brought Guests Modal */}
      <Modal
        open={Boolean(profileVendor)}
        onClose={() => {
          setProfileVendor(null);
          setProfileData(null);
        }}
        title={profileVendor ? `${profileVendor.name} (${profileVendor.code})` : 'Vendor Profile'}
        subtitle={
          profileVendor
            ? `${profileVendor.type.replace('_', ' ').toUpperCase()} · ${profileVendor.contactPerson || 'No contact person'} · ${profileVendor.phone || profileVendor.email || 'No contact'}`
            : ''
        }
        maxWidth="max-w-4xl"
      >
        {profileLoading ? (
          <TableSkeleton rows={5} />
        ) : profileData ? (
          <div className="space-y-4">
            {/* Summary Metrics */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              <div className="rounded-lg bg-[var(--pms-bg)] p-3">
                <div className="flex items-center gap-1 text-[11px] text-[var(--pms-text-muted)]">
                  <CalendarDays className="h-3.5 w-3.5" /> Bookings
                </div>
                <div className="mt-1 text-lg font-bold tabular-nums text-[var(--pms-navy)]">
                  {profileData.summary.bookingCount}
                </div>
                {profileData.summary.cancelledCount > 0 && (
                  <div className="text-[10px] text-[var(--pms-text-muted)]">
                    +{profileData.summary.cancelledCount} cancelled
                  </div>
                )}
              </div>
              <div className="rounded-lg bg-[var(--pms-bg)] p-3">
                <div className="flex items-center gap-1 text-[11px] text-[var(--pms-text-muted)]">
                  <Users className="h-3.5 w-3.5" /> Guests Brought
                </div>
                <div className="mt-1 text-lg font-bold tabular-nums text-[var(--pms-navy)]">
                  {profileData.summary.totalGuests}
                </div>
              </div>
              <div className="rounded-lg bg-[var(--pms-bg)] p-3">
                <div className="flex items-center gap-1 text-[11px] text-[var(--pms-text-muted)]">
                  <BedDouble className="h-3.5 w-3.5" /> Rooms Booked
                </div>
                <div className="mt-1 text-lg font-bold tabular-nums">
                  {profileData.summary.totalRooms}
                </div>
              </div>
              <div className="rounded-lg bg-[var(--pms-bg)] p-3">
                <div className="flex items-center gap-1 text-[11px] text-[var(--pms-text-muted)]">
                  <IndianRupee className="h-3.5 w-3.5" /> Total Value
                </div>
                <div className="mt-1 text-lg font-bold tabular-nums">
                  ₹{profileData.summary.totalRevenue.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="rounded-lg bg-[var(--pms-bg)] p-3">
                <div className="text-[11px] text-[var(--pms-text-muted)]">
                  Commission ({profileData.vendor.commissionPercent || 0}%)
                </div>
                <div className="mt-1 text-lg font-bold tabular-nums text-emerald-700">
                  ₹{profileData.summary.commissionEarned.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {/* Contact & GST Details Bar */}
            {(profileData.vendor.address || profileData.vendor.gstNumber || profileData.vendor.notes) && (
              <div className="rounded-lg border border-[var(--pms-border)] bg-[var(--pms-card)] px-3.5 py-2.5 text-xs text-[var(--pms-text-muted)] flex flex-wrap gap-x-5 gap-y-1">
                {profileData.vendor.gstNumber && <span>GST: <strong className="text-[var(--pms-text)]">{profileData.vendor.gstNumber}</strong></span>}
                {profileData.vendor.address && <span>Address: <strong className="text-[var(--pms-text)]">{profileData.vendor.address}</strong></span>}
                {profileData.vendor.notes && <span>Notes: {profileData.vendor.notes}</span>}
              </div>
            )}

            {/* Tabs: Bookings Brought vs Guests Directory */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pms-border)] pb-2">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setProfileTab('bookings')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${profileTab === 'bookings' ? 'bg-[var(--pms-navy)] text-white' : 'bg-[var(--pms-bg)] text-[var(--pms-text)]'}`}
                >
                  Bookings Brought ({profileData.bookings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setProfileTab('guests')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${profileTab === 'guests' ? 'bg-[var(--pms-navy)] text-white' : 'bg-[var(--pms-bg)] text-[var(--pms-text)]'}`}
                >
                  Guests Brought ({profileData.guests.length})
                </button>
              </div>
              {profileTab === 'guests' && (
                <input
                  value={guestSearch}
                  onChange={(e) => setGuestSearch(e.target.value)}
                  placeholder="Search guest or booking #..."
                  className="h-8 w-52 rounded-lg border border-[var(--pms-border)] px-2.5 text-xs"
                />
              )}
            </div>

            {profileTab === 'bookings' ? (
              profileData.bookings.length === 0 ? (
                <EmptyState
                  title="No bookings from this vendor yet"
                  description="When you create an Advance Booking with this vendor selected, it automatically appears here."
                />
              ) : (
                <div className="overflow-x-auto rounded-lg border border-[var(--pms-border)]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--pms-border)] bg-[var(--pms-bg)] uppercase text-[var(--pms-text-muted)]">
                      <tr>
                        <th className="px-3 py-2.5">Booking #</th>
                        <th className="px-3 py-2.5">Lead &amp; Guests</th>
                        <th className="px-3 py-2.5">Rooms</th>
                        <th className="px-3 py-2.5">Stay Dates</th>
                        <th className="px-3 py-2.5">Bill / Paid</th>
                        <th className="px-3 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--pms-border)]">
                      {profileData.bookings.map((b) => {
                        const allGuestNames = Array.from(
                          new Set(
                            [
                              b.guestName,
                              ...(b.rooms || []).flatMap((r) =>
                                (r.guests && r.guests.length ? r.guests.map((g) => g.name) : [r.guestName]).filter(Boolean)
                              ),
                            ].filter(Boolean)
                          )
                        );
                        return (
                          <tr key={b._id}>
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-[var(--pms-navy)]">{b.bookingNumber}</div>
                              {b.vendorReference && (
                                <div className="text-[11px] text-[var(--pms-text-muted)]">Ref: {b.vendorReference}</div>
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-medium">{b.guestName}</div>
                              <div className="text-[11px] text-[var(--pms-text-muted)]">
                                {allGuestNames.length > 1 ? `Guests: ${allGuestNames.join(', ')}` : (b.guestPhone || 'No phone')}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              {(b.rooms || []).map((r, i) => (
                                <div key={r._id || i}>
                                  {typeof r.roomId === 'object' && r.roomId ? `Room ${r.roomId.roomNumber} (${r.roomType})` : r.roomType}{' '}
                                  <span className="text-[var(--pms-text-muted)] capitalize">· {r.status.replace('_', ' ')}</span>
                                </div>
                              ))}
                            </td>
                            <td className="px-3 py-2.5 tabular-nums">
                              {new Date(b.checkInAt).toLocaleDateString('en-IN')} – {new Date(b.checkOutAt).toLocaleDateString('en-IN')}
                            </td>
                            <td className="px-3 py-2.5 tabular-nums">
                              <div className="font-semibold">₹{(b.amountToPay || 0).toLocaleString('en-IN')}</div>
                              <div className="text-[11px] text-emerald-700">Paid ₹{(b.advanceAmount || 0).toLocaleString('en-IN')}</div>
                            </td>
                            <td className="px-3 py-2.5 capitalize">
                              <span className="rounded-full bg-[var(--pms-bg)] px-2 py-0.5 font-semibold">
                                {b.status.replace('_', ' ')}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : profileData.guests.length === 0 ? (
              <EmptyState title="No guests recorded for this vendor yet" />
            ) : (
              <div className="overflow-x-auto rounded-lg border border-[var(--pms-border)]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--pms-border)] bg-[var(--pms-bg)] uppercase text-[var(--pms-text-muted)]">
                    <tr>
                      <th className="px-3 py-2.5">Guest Name</th>
                      <th className="px-3 py-2.5">Room</th>
                      <th className="px-3 py-2.5">Booking #</th>
                      <th className="px-3 py-2.5">Dates</th>
                      <th className="px-3 py-2.5">ID Proof</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--pms-border)]">
                    {profileData.guests
                      .filter((g) => {
                        if (!guestSearch) return true;
                        const q = guestSearch.toLowerCase();
                        return (
                          g.name.toLowerCase().includes(q) ||
                          g.bookingNumber.toLowerCase().includes(q) ||
                          g.phone.toLowerCase().includes(q)
                        );
                      })
                      .map((g, idx) => (
                        <tr key={`${g.bookingId}-${idx}`}>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold">{g.name}</div>
                            <div className="text-[11px] text-[var(--pms-text-muted)]">{g.phone || 'No mobile'}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div>{g.roomLabel}</div>
                            <div className="text-[11px] capitalize text-[var(--pms-text-muted)]">{g.roomStatus.replace('_', ' ')}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-mono font-semibold text-[var(--pms-navy)]">{g.bookingNumber}</div>
                            {g.vendorReference && <div className="text-[11px] text-[var(--pms-text-muted)]">Ref: {g.vendorReference}</div>}
                          </td>
                          <td className="px-3 py-2.5 tabular-nums">
                            {new Date(g.checkInAt).toLocaleDateString('en-IN')} – {new Date(g.checkOutAt).toLocaleDateString('en-IN')}
                          </td>
                          <td className="px-3 py-2.5">
                            <div>{g.idType ? `${g.idType.toUpperCase()} ${g.idNumber || ''}` : 'Not recorded'}</div>
                            {g.idDocumentUrl && (
                              <a
                                href={resolveMediaUrl(g.idDocumentUrl)}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                              >
                                <FileText className="h-3 w-3" />
                                View ID
                              </a>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
