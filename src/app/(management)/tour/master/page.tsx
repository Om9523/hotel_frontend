'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch, ApiClientError } from '@/lib/api';
import {
  TourActivity,
  TourCustomer,
  TourDestination,
  TourHotel,
  TourItinerary,
  TourItineraryVersion,
  TourLead,
  TourVehicle,
  TourVendor,
  TourVendorScheduleResponse,
} from '@/lib/tourTypes';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { Plus, MapPin, Building2, Car, Compass, Users, Briefcase, Package, MessageCircle, Pencil, CalendarClock } from 'lucide-react';
import { buildItineraryWhatsAppUrl } from '@/lib/whatsappShare';

type TabKey = 'packages' | 'destinations' | 'hotels' | 'vehicles' | 'activities' | 'vendors' | 'schedule' | 'customers';

export default function TourMasterPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [tab, setTab] = useState<TabKey>('packages');
  const [packages, setPackages] = useState<TourItinerary[]>([]);
  const [destinations, setDestinations] = useState<TourDestination[]>([]);
  const [hotels, setHotels] = useState<TourHotel[]>([]);
  const [vehicles, setVehicles] = useState<TourVehicle[]>([]);
  const [activities, setActivities] = useState<TourActivity[]>([]);
  const [vendors, setVendors] = useState<TourVendor[]>([]);
  const [customers, setCustomers] = useState<TourCustomer[]>([]);
  const [leads, setLeads] = useState<TourLead[]>([]);
  const [scheduleData, setScheduleData] = useState<TourVendorScheduleResponse | null>(null);
  const [scheduleFrom, setScheduleFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [scheduleTo, setScheduleTo] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [scheduleCategory, setScheduleCategory] = useState('');
  const [scheduleStatusFilter, setScheduleStatusFilter] = useState<'all' | 'free' | 'booked'>('all');

  const [modalKind, setModalKind] = useState<TabKey | null>(null);
  const [editingVendorId, setEditingVendorId] = useState<string | null>(null);
  const [rateHotel, setRateHotel] = useState<TourHotel | null>(null);
  const [sendPkg, setSendPkg] = useState<TourItinerary | null>(null);
  const [sendPkgForm, setSendPkgForm] = useState({
    leadId: '',
    clientName: '',
    clientPhone: '',
    nights: 3,
    daysCount: 4,
    paxAdults: 2,
  });
  const [sendingPkg, setSendingPkg] = useState(false);

  const [destForm, setDestForm] = useState({ name: '', state: '', bestSeason: '', highlights: '' });
  const [vendorForm, setVendorForm] = useState({
    name: '',
    category: 'transport',
    contactPerson: '',
    phone: '',
    email: '',
    city: '',
    gstNumber: '',
    bankDetails: '',
    notes: '',
  });
  const [hotelForm, setHotelForm] = useState({ destinationId: '', vendorId: '', name: '', starRating: 3, phone: '' });
  const [rateForm, setRateForm] = useState({
    roomCategory: 'Deluxe',
    mealPlan: 'MAP',
    seasonName: 'Standard',
    validFrom: new Date().toISOString().slice(0, 10),
    validTo: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
    baseRatePerNight: 3500,
    extraBedRate: 900,
    childRate: 600,
  });
  const [vehForm, setVehForm] = useState({ name: '', vehicleType: 'suv', capacity: 6, rateType: 'per_day', baseRate: 3000, driverAllowancePerDay: 400 });
  const [actForm, setActForm] = useState({ destinationId: '', title: '', category: 'sightseeing', pricingBasis: 'per_person', costPrice: 500, durationHours: 3 });
  const [pkgForm, setPkgForm] = useState({ title: '', code: '', nights: 3, daysCount: 4, packageCategory: 'Deluxe', highlights: '' });

  const canWrite = ['manager', 'operations', 'sales_agent'].includes(user?.role || '');

  const loadAll = useCallback(async () => {
    try {
      const [pkg, dst, htl, veh, act, vnd, cst, ldRes] = await Promise.all([
        apiFetch<TourItinerary[]>('/tour/itineraries?isTemplate=true'),
        apiFetch<TourDestination[]>('/tour/destinations'),
        apiFetch<TourHotel[]>('/tour/hotels'),
        apiFetch<TourVehicle[]>('/tour/vehicles'),
        apiFetch<TourActivity[]>('/tour/activities'),
        apiFetch<TourVendor[]>('/tour/vendors'),
        apiFetch<TourCustomer[]>('/tour/customers'),
        apiFetch<{ items: TourLead[] }>('/tour/leads?limit=50').catch(() => ({ items: [] })),
      ]);
      setPackages(pkg);
      setDestinations(dst);
      setHotels(htl);
      setVehicles(veh);
      setActivities(act);
      setVendors(vnd);
      setCustomers(cst);
      setLeads(ldRes.items);
    } catch {
      showToast({ type: 'error', title: 'Failed to load Tour master data' });
    }
  }, [showToast]);

  const loadSchedule = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (scheduleFrom) params.set('from', scheduleFrom);
      if (scheduleTo) params.set('to', scheduleTo);
      if (scheduleCategory) params.set('category', scheduleCategory);
      const res = await apiFetch<TourVendorScheduleResponse>(`/tour/vendors/schedule?${params.toString()}`);
      setScheduleData(res);
    } catch {
      // ignore initial background failure
    }
  }, [scheduleFrom, scheduleTo, scheduleCategory]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const requestedTab = new URLSearchParams(window.location.search).get('tab') as TabKey | null;
    if (requestedTab && ['packages', 'destinations', 'hotels', 'vehicles', 'activities', 'vendors', 'schedule', 'customers'].includes(requestedTab)) {
      setTab(requestedTab);
    }
  }, []);

  const handleSaveMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (modalKind === 'destinations') {
        await apiFetch('/tour/destinations', { method: 'POST', body: JSON.stringify(destForm) });
      } else if (modalKind === 'vendors') {
        if (editingVendorId) {
          await apiFetch(`/tour/vendors/${editingVendorId}`, {
            method: 'PATCH',
            body: JSON.stringify(vendorForm),
          });
        } else {
          await apiFetch('/tour/vendors', { method: 'POST', body: JSON.stringify(vendorForm) });
        }
        setEditingVendorId(null);
      } else if (modalKind === 'hotels') {
        await apiFetch('/tour/hotels', {
          method: 'POST',
          body: JSON.stringify({ ...hotelForm, vendorId: hotelForm.vendorId || null }),
        });
      } else if (modalKind === 'vehicles') {
        await apiFetch('/tour/vehicles', { method: 'POST', body: JSON.stringify(vehForm) });
      } else if (modalKind === 'activities') {
        await apiFetch('/tour/activities', { method: 'POST', body: JSON.stringify(actForm) });
      } else if (modalKind === 'packages') {
        const res = await apiFetch<{ itinerary: TourItinerary }>('/tour/itineraries', {
          method: 'POST',
          body: JSON.stringify({ ...pkgForm, isTemplate: true }),
        });
        showToast({ type: 'success', title: 'Package template created' });
        setModalKind(null);
        router.push(`/tour/itineraries/${res.itinerary._id}`);
        return;
      }
      showToast({ type: 'success', title: 'Saved successfully' });
      setModalKind(null);
      loadAll();
      loadSchedule();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const handleAddRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rateHotel) return;
    try {
      await apiFetch(`/tour/hotels/${rateHotel._id}/rates`, {
        method: 'POST',
        body: JSON.stringify(rateForm),
      });
      showToast({ type: 'success', title: 'Season rate added' });
      setRateHotel(null);
      loadAll();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Rate save failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const openSendPackageModal = (pkg: TourItinerary) => {
    setSendPkg(pkg);
    setSendPkgForm({
      leadId: '',
      clientName: '',
      clientPhone: '',
      nights: pkg.nights || 3,
      daysCount: pkg.daysCount || 4,
      paxAdults: 2,
    });
  };

  const handleDispatchPackage = async (sendViaWhatsApp: boolean) => {
    if (!sendPkg) return;
    if (!sendPkgForm.leadId && (!sendPkgForm.clientName.trim() || !sendPkgForm.clientPhone.trim())) {
      showToast({ type: 'error', title: 'Select a Lead or enter Client Name & Mobile' });
      return;
    }
    setSendingPkg(true);
    try {
      const selectedLead = leads.find((l) => l._id === sendPkgForm.leadId);
      const clientName = selectedLead?.name || sendPkgForm.clientName.trim();
      const clientPhone = selectedLead?.phone || sendPkgForm.clientPhone.trim();

      const res = await apiFetch<{ itinerary: TourItinerary; version: TourItineraryVersion }>(
        '/tour/itineraries',
        {
          method: 'POST',
          body: JSON.stringify({
            title: `${clientName} — ${sendPkg.title}`,
            templateId: sendPkg._id,
            leadId: sendPkgForm.leadId || null,
            clientName,
            clientPhone,
            nights: sendPkgForm.nights,
            daysCount: sendPkgForm.daysCount,
            paxAdults: sendPkgForm.paxAdults,
          }),
        }
      );

      if (sendViaWhatsApp) {
        await apiFetch(`/tour/itineraries/versions/${res.version._id}/send`, {
          method: 'POST',
          body: JSON.stringify({ sendWhatsApp: false }),
        }).catch(() => {});
        const url = buildItineraryWhatsAppUrl({
          phone: clientPhone,
          clientName,
          itinerary: res.itinerary,
          version: res.version,
        });
        window.open(url, '_blank', 'noopener,noreferrer');
        showToast({ type: 'success', title: `Opening ${sendPkg.title} in WhatsApp` });
        setSendPkg(null);
      } else {
        showToast({ type: 'success', title: 'Quote created from package' });
        setSendPkg(null);
        router.push(`/tour/itineraries/${res.itinerary._id}`);
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to prepare package',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setSendingPkg(false);
    }
  };

  const TABS: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'packages', label: `Packages (${packages.length})`, icon: Package },
    { key: 'destinations', label: `Destinations (${destinations.length})`, icon: MapPin },
    { key: 'hotels', label: `Hotels & Rates (${hotels.length})`, icon: Building2 },
    { key: 'vehicles', label: `Vehicles (${vehicles.length})`, icon: Car },
    { key: 'activities', label: `Activities (${activities.length})`, icon: Compass },
    { key: 'vendors', label: `Suppliers (${vendors.length})`, icon: Briefcase },
    { key: 'schedule', label: 'Cab & Driver Schedule', icon: CalendarClock },
    { key: 'customers', label: `Customers (${customers.length})`, icon: Users },
  ];

  const filteredScheduleVendors = (scheduleData?.vendors || []).filter((entry) => {
    if (scheduleStatusFilter === 'free') return entry.isFreeInRange;
    if (scheduleStatusFilter === 'booked') return !entry.isFreeInRange;
    return true;
  });

  const filteredDriverVehicles = (scheduleData?.driverVehicles || []).filter((drv) => {
    if (scheduleStatusFilter === 'free') return drv.isFreeInRange;
    if (scheduleStatusFilter === 'booked') return !drv.isFreeInRange;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  tab === t.key
                    ? 'bg-navy text-white'
                    : 'border border-borderWarm bg-surface text-inkMuted hover:bg-mutedSurface'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
        {canWrite && tab !== 'customers' && tab !== 'schedule' && (
          <button
            type="button"
            onClick={() => {
              if (tab === 'vendors') {
                setEditingVendorId(null);
                setVendorForm({
                  name: '',
                  category: 'transport',
                  contactPerson: '',
                  phone: '',
                  email: '',
                  city: '',
                  gstNumber: '',
                  bankDetails: '',
                  notes: '',
                });
              }
              setModalKind(tab);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy px-3.5 text-xs font-semibold text-white hover:bg-navy-hover"
          >
            <Plus className="h-4 w-4" />
            Add {tab === 'vendors' ? 'Supplier' : tab.slice(0, -1)}
          </button>
        )}
      </div>

      {tab === 'packages' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {packages.map((p) => (
            <div key={p._id} className="rounded-xl border border-borderWarm bg-surface p-4 shadow-card flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded bg-navy-soft px-2 py-0.5 font-mono text-[11px] font-bold text-navy">
                      {p.code}
                    </span>
                    <h4 className="mt-1.5 font-heading text-base font-bold text-ink">{p.title}</h4>
                  </div>
                  <span className="rounded-full bg-canvas px-2.5 py-0.5 text-xs font-semibold text-inkMuted">
                    {p.nights}N / {p.daysCount}D
                  </span>
                </div>
                <p className="mt-2 text-xs text-inkMuted">{p.highlights || 'Domestic package template'}</p>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-borderWarm pt-3">
                <div>
                  <span className="text-[11px] text-inkMuted">Starting at</span>
                  <p className="text-sm font-bold text-ink tabular-nums">
                    ₹{(p.startingPricePerPerson || 0).toLocaleString('en-IN')} / person
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {(user?.role === 'manager' || user?.role === 'sales_agent') && (
                    <button
                      type="button"
                      onClick={() => openSendPackageModal(p)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Send to Client
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => router.push(`/tour/itineraries/${p._id}`)}
                    className="h-8 rounded-lg bg-navy px-2.5 text-xs font-semibold text-white hover:bg-navy-hover"
                  >
                    Edit Template
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'destinations' && (
        <div className="overflow-x-auto rounded-xl border border-borderWarm bg-surface">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-borderWarm bg-canvas text-[11px] font-semibold uppercase text-inkMuted">
              <tr><th className="px-4 py-3">Destination</th><th className="px-4 py-3">State</th><th className="px-4 py-3">Best Season</th><th className="px-4 py-3">Highlights</th></tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {destinations.map((d) => (
                <tr key={d._id}><td className="px-4 py-3 font-semibold text-ink">{d.name}</td><td className="px-4 py-3">{d.state}</td><td className="px-4 py-3">{d.bestSeason || '—'}</td><td className="px-4 py-3 text-inkMuted">{d.highlights || '—'}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'hotels' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {hotels.map((h) => (
            <div key={h._id} className="rounded-xl border border-borderWarm bg-surface p-4 shadow-card space-y-2.5">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-heading text-sm font-bold text-ink">{h.name} ({h.starRating} Star)</h4>
                  <p className="text-xs text-inkMuted">
                    {typeof h.destinationId === 'object' ? h.destinationId.name : ''} · {h.phone || 'No phone'}
                  </p>
                </div>
                {canWrite && (
                  <button type="button" onClick={() => setRateHotel(h)} className="h-7 rounded border border-borderWarm px-2.5 text-xs font-semibold text-navy hover:bg-navy-soft">
                    + Season Rate
                  </button>
                )}
              </div>
              <div className="divide-y divide-borderWarm rounded border border-borderWarm text-xs">
                {h.seasonRates.length === 0 ? (
                  <p className="p-2.5 text-inkMuted">No rates configured.</p>
                ) : (
                  h.seasonRates.map((r) => (
                    <div key={r._id} className="flex items-center justify-between px-2.5 py-1.5">
                      <span>
                        <b>{r.roomCategory}</b> ({r.mealPlan}) · {r.seasonName}
                      </span>
                      <span className="font-bold tabular-nums">₹{r.baseRatePerNight.toLocaleString('en-IN')}/night</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'vehicles' && (
        <div className="overflow-x-auto rounded-xl border border-borderWarm bg-surface">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-borderWarm bg-canvas text-[11px] font-semibold uppercase text-inkMuted">
              <tr><th className="px-4 py-3">Vehicle</th><th className="px-4 py-3">Seats</th><th className="px-4 py-3">Billing Basis</th><th className="px-4 py-3">Base Rate</th><th className="px-4 py-3">Driver Bata</th></tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {vehicles.map((v) => (
                <tr key={v._id}><td className="px-4 py-3 font-semibold">{v.name}</td><td className="px-4 py-3">{v.capacity}</td><td className="px-4 py-3 uppercase">{v.rateType.replace('_', ' ')}</td><td className="px-4 py-3 font-bold">₹{v.baseRate.toLocaleString('en-IN')}</td><td className="px-4 py-3">₹{v.driverAllowancePerDay}/day</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'activities' && (
        <div className="overflow-x-auto rounded-xl border border-borderWarm bg-surface">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-borderWarm bg-canvas text-[11px] font-semibold uppercase text-inkMuted">
              <tr><th className="px-4 py-3">Activity</th><th className="px-4 py-3">Destination</th><th className="px-4 py-3">Pricing Basis</th><th className="px-4 py-3">Supplier Cost</th></tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {activities.map((a) => (
                <tr key={a._id}><td className="px-4 py-3 font-semibold">{a.title}</td><td className="px-4 py-3">{typeof a.destinationId === 'object' ? a.destinationId.name : ''}</td><td className="px-4 py-3 uppercase">{a.pricingBasis.replace('_', ' ')}</td><td className="px-4 py-3 font-bold">₹{a.costPrice.toLocaleString('en-IN')}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'vendors' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-borderWarm bg-canvas px-4 py-2.5 text-xs">
            <span className="text-inkMuted">
              Check which suppliers are currently assigned, where they are booked, and when they are next free.
            </span>
            <button
              type="button"
              onClick={() => setTab('schedule')}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-navy px-3 font-semibold text-white hover:bg-navy-hover"
            >
              <CalendarClock className="h-3.5 w-3.5" /> View Vendor Schedule &amp; Free Dates
            </button>
          </div>
          <div className="overflow-x-auto rounded-xl border border-borderWarm bg-surface">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-borderWarm bg-canvas text-[11px] font-semibold uppercase text-inkMuted">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Supplier Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">City / GSTIN</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderWarm">
                {vendors.map((v) => (
                  <tr key={v._id}>
                    <td className="px-4 py-3 font-mono font-bold text-navy">{v.code}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{v.name}</div>
                      {v.bankDetails && (
                        <div className="text-[11px] text-inkMuted">Bank/UPI: {v.bankDetails}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 uppercase text-xs font-semibold">{v.category.replace('_', ' ')}</td>
                    <td className="px-4 py-3">
                      <div>{v.contactPerson || '—'} · {v.phone || '—'}</div>
                      {v.email && <div className="text-[11px] text-inkMuted">{v.email}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <div>{v.city || '—'}</div>
                      {v.gstNumber && <div className="font-mono text-[11px] text-inkMuted">{v.gstNumber}</div>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVendorId(v._id);
                            setVendorForm({
                              name: v.name || '',
                              category: v.category || 'transport',
                              contactPerson: v.contactPerson || '',
                              phone: v.phone || '',
                              email: v.email || '',
                              city: v.city || '',
                              gstNumber: v.gstNumber || '',
                              bankDetails: v.bankDetails || '',
                              notes: v.notes || '',
                            });
                            setModalKind('vendors');
                          }}
                          className="inline-flex h-7 items-center gap-1 rounded border border-borderWarm px-2 text-xs font-semibold hover:bg-mutedSurface"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'schedule' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-borderWarm bg-surface p-4 shadow-card text-xs">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block font-semibold uppercase text-inkMuted">Check Dates From</label>
                <input
                  type="date"
                  value={scheduleFrom}
                  onChange={(e) => setScheduleFrom(e.target.value)}
                  className="mt-1 h-9 rounded border border-borderWarm px-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold uppercase text-inkMuted">To</label>
                <input
                  type="date"
                  value={scheduleTo}
                  onChange={(e) => setScheduleTo(e.target.value)}
                  className="mt-1 h-9 rounded border border-borderWarm px-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold uppercase text-inkMuted">Category</label>
                <select
                  value={scheduleCategory}
                  onChange={(e) => setScheduleCategory(e.target.value)}
                  className="mt-1 h-9 rounded border border-borderWarm px-2.5 text-sm"
                >
                  <option value="">All Cab, Driver &amp; Guide Vendors</option>
                  <option value="transport">Transport / Cab / Bus</option>
                  <option value="guide">Tour Guide</option>
                  <option value="activity_operator">Activity Operator</option>
                  <option value="hotel">Partner Hotels (Multi-room)</option>
                  <option value="dmc">DMC</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold uppercase text-inkMuted">Availability</label>
                <select
                  value={scheduleStatusFilter}
                  onChange={(e) => setScheduleStatusFilter(e.target.value as 'all' | 'free' | 'booked')}
                  className="mt-1 h-9 rounded border border-borderWarm px-2.5 text-sm"
                >
                  <option value="all">All</option>
                  <option value="free">Free Only</option>
                  <option value="booked">Booked Only</option>
                </select>
              </div>
            </div>
            {scheduleData && (
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-lg border border-borderWarm bg-canvas px-3 py-1.5 font-semibold">
                  Drivers/Cabs Tracked: {scheduleData.summary.totalDriversTracked ?? 0}
                </span>
                <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800">
                  Free Operators: {scheduleData.summary.freeCount}
                </span>
                <span className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 font-semibold text-rose-800">
                  Booked Operators: {scheduleData.summary.bookedCount}
                </span>
              </div>
            )}
          </div>

          {/* 1. Individual Drivers & Vehicles Roster */}
          <div className="rounded-xl border border-borderWarm bg-surface p-4 shadow-card space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-sm font-bold text-ink flex items-center gap-1.5">
                  <Car className="h-4 w-4 text-navy" />
                  Drivers &amp; Vehicles Schedule ({filteredDriverVehicles.length})
                </h3>
                <p className="text-[11px] text-inkMuted">
                  Tracks each individual cab, bus, and driver — where assigned, for which client, booked dates, and next free date.
                </p>
              </div>
            </div>
            {filteredDriverVehicles.length === 0 ? (
              <p className="rounded-lg border border-dashed border-borderWarm bg-canvas px-3 py-4 text-center text-inkMuted">
                No driver or vehicle assignments found for this filter yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {filteredDriverVehicles.map((drv) => (
                  <div key={drv.key} className="rounded-xl border border-borderWarm bg-canvas p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-navy">
                            {drv.vehicleNumber || 'NO VEHICLE #'}
                          </span>
                          <span className="rounded bg-surface px-1.5 py-0.5 border border-borderWarm uppercase text-[10px] font-semibold">
                            {drv.serviceType}
                          </span>
                        </div>
                        <p className="mt-0.5 font-heading text-sm font-bold text-ink">
                          {drv.driverName} {drv.driverPhone ? `· ${drv.driverPhone}` : ''}
                        </p>
                        <p className="text-[11px] text-inkMuted">Supplier: {drv.vendorName}</p>
                      </div>
                      <div className="text-right space-y-1">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                            drv.isFreeInRange
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {drv.isFreeInRange ? 'Free in Selected Dates' : `Booked (${drv.overlappingCount})`}
                        </span>
                        <p className="text-[11px] text-inkMuted">
                          {drv.isFreeInRange ? 'Available now' : 'Next Free'}:{' '}
                          <b className="text-ink">
                            {new Date(`${drv.nextFreeDate}T00:00:00`).toLocaleDateString('en-IN')}
                          </b>
                        </p>
                      </div>
                    </div>

                    <div className="divide-y divide-borderWarm rounded-lg border border-borderWarm bg-surface">
                      {drv.upcomingAssignments.map((a) => {
                        const isOverlapping = drv.overlappingAssignments.some(
                          (o) => o.voucherId === a.voucherId
                        );
                        return (
                          <div
                            key={a.voucherId}
                            className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 ${
                              isOverlapping ? 'bg-rose-50/70' : ''
                            }`}
                          >
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Link
                                  href={`/tour/bookings/${a.bookingId}`}
                                  className="font-mono font-bold text-navy underline"
                                >
                                  {a.bookingNumber}
                                </Link>
                                <span className="font-semibold text-ink">{a.clientName}</span>
                                {a.clientPhone && <span className="text-inkMuted">({a.clientPhone})</span>}
                              </div>
                              <div className="text-[11px] text-inkMuted">
                                <b>Where:</b> {a.location}
                              </div>
                            </div>
                            <div className="text-right tabular-nums">
                              <div className={`font-semibold ${isOverlapping ? 'text-rose-700' : 'text-ink'}`}>
                                {new Date(`${a.startDate}T00:00:00`).toLocaleDateString('en-IN')} →{' '}
                                {new Date(`${a.endDate}T00:00:00`).toLocaleDateString('en-IN')}
                              </div>
                              <div className="text-[10px] uppercase text-inkMuted">
                                {a.voucherNumber} · {a.vendorStatus}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. Transport Operators, Guides & Activity Vendors */}
          <div className="space-y-2">
            <h3 className="font-heading text-sm font-bold text-ink">
              Transport Operators, Guides &amp; Vendors ({filteredScheduleVendors.length})
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredScheduleVendors.map((entry) => (
                <div key={entry.vendor._id} className="rounded-xl border border-borderWarm bg-surface p-4 shadow-card space-y-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold text-navy">{entry.vendor.code}</span>
                        <span className="rounded bg-canvas px-1.5 py-0.5 border border-borderWarm uppercase text-[10px] font-semibold">
                          {entry.vendor.category.replace('_', ' ')}
                        </span>
                        {entry.vendor.city && (
                          <span className="text-[11px] text-inkMuted">· {entry.vendor.city}</span>
                        )}
                      </div>
                      <h4 className="mt-0.5 font-heading text-sm font-bold text-ink">{entry.vendor.name}</h4>
                      <p className="text-[11px] text-inkMuted">
                        {entry.vendor.contactPerson || 'Contact'} · {entry.vendor.phone || 'No phone'}
                      </p>
                    </div>
                    <div className="text-right space-y-1">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          entry.isMultiInventory
                            ? 'bg-sky-50 text-sky-800 border border-sky-200'
                            : entry.isFreeInRange
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {entry.isMultiInventory
                          ? `Multi-room (${entry.overlappingCount} in range)`
                          : entry.isFreeInRange
                            ? 'Free in Selected Dates'
                            : `Booked (${entry.overlappingCount})`}
                      </span>
                      {!entry.isMultiInventory && (
                        <p className="text-[11px] text-inkMuted">
                          {entry.isFreeInRange ? 'Available from' : 'Next Free'}:{' '}
                          <b className="text-ink">
                            {new Date(`${entry.nextFreeDate}T00:00:00`).toLocaleDateString('en-IN')}
                          </b>
                        </p>
                      )}
                    </div>
                  </div>

                {entry.upcomingAssignments.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-borderWarm bg-canvas px-3 py-2.5 text-center text-inkMuted">
                    No active or upcoming bookings — completely available.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    <p className="font-semibold uppercase text-[10px] text-inkMuted">
                      Active &amp; Upcoming Assignments ({entry.upcomingAssignments.length})
                    </p>
                    <div className="divide-y divide-borderWarm rounded-lg border border-borderWarm bg-canvas">
                      {entry.upcomingAssignments.map((a) => {
                        const isOverlapping = entry.overlappingAssignments.some(
                          (o) => o.voucherId === a.voucherId
                        );
                        return (
                          <div
                            key={a.voucherId}
                            className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 ${
                              isOverlapping ? 'bg-rose-50/70' : ''
                            }`}
                          >
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Link
                                  href={`/tour/bookings/${a.bookingId}`}
                                  className="font-mono font-bold text-navy underline"
                                >
                                  {a.bookingNumber}
                                </Link>
                                <span className="font-semibold text-ink">{a.clientName}</span>
                                {a.clientPhone && <span className="text-inkMuted">({a.clientPhone})</span>}
                              </div>
                              <div className="text-[11px] text-inkMuted">
                                <b>Where:</b> {a.location}
                                {a.vehicleNumber ? ` · Vehicle: ${a.vehicleNumber}` : ''}
                                {a.driverName ? ` · Driver: ${a.driverName}` : ''}
                              </div>
                            </div>
                            <div className="text-right tabular-nums">
                              <div className={`font-semibold ${isOverlapping ? 'text-rose-700' : 'text-ink'}`}>
                                {new Date(`${a.startDate}T00:00:00`).toLocaleDateString('en-IN')} →{' '}
                                {new Date(`${a.endDate}T00:00:00`).toLocaleDateString('en-IN')}
                              </div>
                              <div className="text-[10px] uppercase text-inkMuted">
                                {a.voucherNumber} · {a.vendorStatus}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'customers' && (
        <div className="overflow-x-auto rounded-xl border border-borderWarm bg-surface">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-borderWarm bg-canvas text-[11px] font-semibold uppercase text-inkMuted">
              <tr><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">City / State</th></tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {customers.map((c) => (
                <tr key={c._id}><td className="px-4 py-3 font-semibold">{c.name}</td><td className="px-4 py-3">{c.phone}</td><td className="px-4 py-3">{c.email || '—'}</td><td className="px-4 py-3">{c.city || c.state || '—'}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Generic Create Master Modal */}
      <Modal
        open={Boolean(modalKind)}
        onClose={() => {
          setModalKind(null);
          setEditingVendorId(null);
        }}
        title={
          modalKind === 'vendors'
            ? editingVendorId
              ? 'Edit Supplier (Vendor)'
              : 'Add Supplier (Hotel / Transport / Guide / DMC)'
            : `Add ${modalKind || ''}`
        }
      >
        <form onSubmit={handleSaveMaster} className="space-y-3">
          {modalKind === 'packages' && (
            <>
              <input required placeholder="Package Title (e.g. Rajasthan Royal 4N/5D)" value={pkgForm.title} onChange={(e) => setPkgForm({ ...pkgForm, title: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
              <div className="grid grid-cols-3 gap-2">
                <input placeholder="Code (e.g. PKG-RAJ-4N5D)" value={pkgForm.code} onChange={(e) => setPkgForm({ ...pkgForm, code: e.target.value })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
                <input type="number" min={1} placeholder="Nights" value={pkgForm.nights} onChange={(e) => setPkgForm({ ...pkgForm, nights: Number(e.target.value) })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
                <input type="number" min={1} placeholder="Days" value={pkgForm.daysCount} onChange={(e) => setPkgForm({ ...pkgForm, daysCount: Number(e.target.value) })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
              </div>
              <input placeholder="Highlights" value={pkgForm.highlights} onChange={(e) => setPkgForm({ ...pkgForm, highlights: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
            </>
          )}
          {modalKind === 'destinations' && (
            <>
              <input required placeholder="Destination Name (e.g. Shimla)" value={destForm.name} onChange={(e) => setDestForm({ ...destForm, name: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
              <input required placeholder="State (e.g. Himachal Pradesh)" value={destForm.state} onChange={(e) => setDestForm({ ...destForm, state: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
              <input placeholder="Best Season (e.g. Oct - Jun)" value={destForm.bestSeason} onChange={(e) => setDestForm({ ...destForm, bestSeason: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
            </>
          )}
          {modalKind === 'vendors' && (
            <>
              <input required placeholder="Supplier Name (e.g. Himalayan Cabs / Hotel Snow Crest)" value={vendorForm.name} onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
              <select value={vendorForm.category} onChange={(e) => setVendorForm({ ...vendorForm, category: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-2 text-sm">
                <option value="transport">Transport / Cab / Bus Operator</option>
                <option value="hotel">Partner Hotel</option>
                <option value="guide">Tour Guide</option>
                <option value="dmc">DMC</option>
                <option value="activity_operator">Activity Operator</option>
                <option value="other">Other</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="Contact Person" value={vendorForm.contactPerson} onChange={(e) => setVendorForm({ ...vendorForm, contactPerson: e.target.value })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
                <input placeholder="Phone / WhatsApp" value={vendorForm.phone} onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="Email" value={vendorForm.email} onChange={(e) => setVendorForm({ ...vendorForm, email: e.target.value })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
                <input placeholder="City (e.g. Dehradun)" value={vendorForm.city} onChange={(e) => setVendorForm({ ...vendorForm, city: e.target.value })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="GSTIN (optional)" value={vendorForm.gstNumber} onChange={(e) => setVendorForm({ ...vendorForm, gstNumber: e.target.value })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
                <input placeholder="Bank / UPI Details (for payout)" value={vendorForm.bankDetails} onChange={(e) => setVendorForm({ ...vendorForm, bankDetails: e.target.value })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
              </div>
              <input placeholder="Notes (routes, vehicle types, terms)" value={vendorForm.notes} onChange={(e) => setVendorForm({ ...vendorForm, notes: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
            </>
          )}
          {modalKind === 'hotels' && (
            <>
              <select required value={hotelForm.destinationId} onChange={(e) => setHotelForm({ ...hotelForm, destinationId: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-2 text-sm">
                <option value="">Select Destination *</option>
                {destinations.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
              </select>
              <input required placeholder="Hotel Name" value={hotelForm.name} onChange={(e) => setHotelForm({ ...hotelForm, name: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
              <input placeholder="Phone" value={hotelForm.phone} onChange={(e) => setHotelForm({ ...hotelForm, phone: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
            </>
          )}
          {modalKind === 'vehicles' && (
            <>
              <input required placeholder="Vehicle Name" value={vehForm.name} onChange={(e) => setVehForm({ ...vehForm, name: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" placeholder="Base Rate (₹)" value={vehForm.baseRate} onChange={(e) => setVehForm({ ...vehForm, baseRate: Number(e.target.value) })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
                <input type="number" placeholder="Seats" value={vehForm.capacity} onChange={(e) => setVehForm({ ...vehForm, capacity: Number(e.target.value) })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
              </div>
            </>
          )}
          {modalKind === 'activities' && (
            <>
              <select required value={actForm.destinationId} onChange={(e) => setActForm({ ...actForm, destinationId: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-2 text-sm">
                <option value="">Select Destination *</option>
                {destinations.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
              </select>
              <input required placeholder="Activity Title" value={actForm.title} onChange={(e) => setActForm({ ...actForm, title: e.target.value })} className="h-9 w-full rounded border border-borderWarm px-3 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <select value={actForm.pricingBasis} onChange={(e) => setActForm({ ...actForm, pricingBasis: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm">
                  <option value="per_person">Per Person</option><option value="per_group">Per Group</option>
                </select>
                <input type="number" placeholder="Cost (₹)" value={actForm.costPrice} onChange={(e) => setActForm({ ...actForm, costPrice: Number(e.target.value) })} className="h-9 rounded border border-borderWarm px-3 text-sm" />
              </div>
            </>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalKind(null)} className="h-9 rounded-lg border border-borderWarm px-4 text-sm">Cancel</button>
            <button type="submit" className="h-9 rounded-lg bg-navy px-4 text-sm font-semibold text-white">Save</button>
          </div>
        </form>
      </Modal>

      {/* Add Hotel Season Rate Modal */}
      <Modal open={Boolean(rateHotel)} onClose={() => setRateHotel(null)} title={rateHotel ? `Add Season Rate — ${rateHotel.name}` : 'Rate'}>
        <form onSubmit={handleAddRate} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <input required placeholder="Room Category" value={rateForm.roomCategory} onChange={(e) => setRateForm({ ...rateForm, roomCategory: e.target.value })} className="h-9 rounded border border-borderWarm px-2.5 text-sm" />
            <select value={rateForm.mealPlan} onChange={(e) => setRateForm({ ...rateForm, mealPlan: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm">
              <option value="EP">EP (Room Only)</option><option value="CP">CP (Breakfast)</option><option value="MAP">MAP (Breakfast + Dinner)</option><option value="AP">AP (All Meals)</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input placeholder="Season" value={rateForm.seasonName} onChange={(e) => setRateForm({ ...rateForm, seasonName: e.target.value })} className="h-9 rounded border border-borderWarm px-2.5 text-sm" />
            <input type="date" value={rateForm.validFrom} onChange={(e) => setRateForm({ ...rateForm, validFrom: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm" />
            <input type="date" value={rateForm.validTo} onChange={(e) => setRateForm({ ...rateForm, validTo: e.target.value })} className="h-9 rounded border border-borderWarm px-2 text-sm" />
          </div>
          <input type="number" required placeholder="Base Rate / Night (₹)" value={rateForm.baseRatePerNight} onChange={(e) => setRateForm({ ...rateForm, baseRatePerNight: Number(e.target.value) })} className="h-9 w-full rounded border border-borderWarm px-2.5 text-sm" />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRateHotel(null)} className="h-9 rounded-lg border border-borderWarm px-4 text-sm">Cancel</button>
            <button type="submit" className="h-9 rounded-lg bg-navy px-4 text-sm font-semibold text-white">Add Rate</button>
          </div>
        </form>
      </Modal>

      {/* 1-Click Send Master Package to Client Modal */}
      <Modal
        open={Boolean(sendPkg)}
        onClose={() => setSendPkg(null)}
        title={sendPkg ? `Send Package — ${sendPkg.title}` : 'Send Package'}
        subtitle="Select an existing Lead or enter Client Name & Mobile to send on WhatsApp or customize first"
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold uppercase text-inkMuted">Existing Lead (Optional)</label>
            <select
              value={sendPkgForm.leadId}
              onChange={(e) => {
                const ld = leads.find((l) => l._id === e.target.value);
                setSendPkgForm({
                  ...sendPkgForm,
                  leadId: e.target.value,
                  clientName: ld?.name || '',
                  clientPhone: ld?.phone || '',
                  paxAdults: ld?.paxAdults || sendPkgForm.paxAdults,
                  nights: ld?.nights || sendPkgForm.nights,
                  daysCount: ld?.days || sendPkgForm.daysCount,
                });
              }}
              className="mt-1 h-9 w-full rounded border border-borderWarm px-2 text-sm"
            >
              <option value="">-- Or Enter New Client Below --</option>
              {leads.map((l) => (
                <option key={l._id} value={l._id}>
                  {l.name} ({l.phone})
                </option>
              ))}
            </select>
          </div>

          {!sendPkgForm.leadId && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold uppercase text-inkMuted">Client Name *</label>
                <input
                  placeholder="e.g. Amit Sharma"
                  value={sendPkgForm.clientName}
                  onChange={(e) => setSendPkgForm({ ...sendPkgForm, clientName: e.target.value })}
                  className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold uppercase text-inkMuted">WhatsApp Mobile *</label>
                <input
                  placeholder="10-digit mobile"
                  value={sendPkgForm.clientPhone}
                  onChange={(e) => setSendPkgForm({ ...sendPkgForm, clientPhone: e.target.value })}
                  className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-semibold uppercase text-inkMuted">Nights</label>
              <input
                type="number"
                min={1}
                value={sendPkgForm.nights}
                onChange={(e) => {
                  const n = Math.max(1, Number(e.target.value) || 1);
                  setSendPkgForm({ ...sendPkgForm, nights: n, daysCount: n + 1 });
                }}
                className="mt-1 h-9 w-full rounded border border-borderWarm px-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold uppercase text-inkMuted">Days</label>
              <input
                type="number"
                min={1}
                value={sendPkgForm.daysCount}
                onChange={(e) =>
                  setSendPkgForm({ ...sendPkgForm, daysCount: Math.max(1, Number(e.target.value) || 1) })
                }
                className="mt-1 h-9 w-full rounded border border-borderWarm px-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold uppercase text-inkMuted">Adults</label>
              <input
                type="number"
                min={1}
                value={sendPkgForm.paxAdults}
                onChange={(e) =>
                  setSendPkgForm({ ...sendPkgForm, paxAdults: Math.max(1, Number(e.target.value) || 1) })
                }
                className="mt-1 h-9 w-full rounded border border-borderWarm px-2.5 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSendPkg(null)}
              className="h-9 rounded-lg border border-borderWarm px-3 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={sendingPkg}
              onClick={() => void handleDispatchPackage(false)}
              className="h-9 rounded-lg bg-navy px-3.5 text-xs font-semibold text-white hover:bg-navy-hover disabled:opacity-60"
            >
              Customize in Builder
            </button>
            <button
              type="button"
              disabled={sendingPkg}
              onClick={() => void handleDispatchPackage(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Send on WhatsApp
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
