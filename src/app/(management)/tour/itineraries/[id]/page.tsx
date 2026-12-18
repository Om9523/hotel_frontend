'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiFetch, ApiClientError, API_BASE } from '@/lib/api';
import {
  TourActivity,
  TourHotel,
  TourItinerary,
  TourItineraryDay,
  TourItineraryItem,
  TourItineraryVersion,
  TourVehicle,
} from '@/lib/tourTypes';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { TableSkeleton } from '@/components/ui/Feedback';
import {
  Plus,
  Trash2,
  Save,
  FileDown,
  Copy,
  CheckCircle2,
  ExternalLink,
  MessageCircle,
} from 'lucide-react';
import { buildItineraryWhatsAppUrl } from '@/lib/whatsappShare';

export default function ItineraryBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [itinerary, setItinerary] = useState<TourItinerary | null>(null);
  const [versions, setVersions] = useState<TourItineraryVersion[]>([]);
  const [activeVersion, setActiveVersion] = useState<TourItineraryVersion | null>(null);
  const [hotels, setHotels] = useState<TourHotel[]>([]);
  const [vehicles, setVehicles] = useState<TourVehicle[]>([]);
  const [activities, setActivities] = useState<TourActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Editable state mirroring activeVersion
  const [title, setTitle] = useState('');
  const [nights, setNights] = useState(3);
  const [days, setDays] = useState<TourItineraryDay[]>([]);
  const [paxAdults, setPaxAdults] = useState(2);
  const [paxChildren, setPaxChildren] = useState(0);
  const [pricingMode, setPricingMode] = useState<'per_person' | 'per_group'>('per_person');
  const [markupType, setMarkupType] = useState<'percent' | 'flat'>('percent');
  const [markupValue, setMarkupValue] = useState(15);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [gstPercent, setGstPercent] = useState(5);

  const canWrite = user?.role === 'manager' || user?.role === 'sales_agent';

  const selectVersion = (v: TourItineraryVersion) => {
    setActiveVersion(v);
    setDays(v.days || []);
    setPaxAdults(v.paxAdults);
    setPaxChildren(v.paxChildren);
    setPricingMode(v.pricingMode);
    setMarkupType(v.markupType);
    setMarkupValue(v.markupValue);
    setDiscountAmount(v.discountAmount);
    setGstPercent(v.gstPercent);
  };

  const loadBuilder = useCallback(async () => {
    try {
      const [itRes, hRes, vRes, aRes] = await Promise.all([
        apiFetch<{ itinerary: TourItinerary; versions: TourItineraryVersion[] }>(
          `/tour/itineraries/${id}`
        ),
        apiFetch<TourHotel[]>('/tour/hotels'),
        apiFetch<TourVehicle[]>('/tour/vehicles'),
        apiFetch<TourActivity[]>('/tour/activities'),
      ]);
      setItinerary(itRes.itinerary);
      setTitle(itRes.itinerary.title);
      setNights(itRes.itinerary.nights || Math.max(1, (itRes.versions[0]?.days?.length || 2) - 1));
      setVersions(itRes.versions);
      if (itRes.versions.length > 0) {
        selectVersion(itRes.versions[0]);
      }
      setHotels(hRes);
      setVehicles(vRes);
      setActivities(aRes);
    } catch {
      showToast({ type: 'error', title: 'Failed to load itinerary builder' });
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadBuilder();
  }, [loadBuilder]);

  const addDay = () => {
    setDays((prev) => {
      const next = [
        ...prev,
        {
          dayNumber: prev.length + 1,
          title: `Day ${prev.length + 1}`,
          summary: '',
          mealsIncluded: 'Breakfast & Dinner',
          items: [],
        },
      ];
      setNights(Math.max(1, next.length - 1));
      return next;
    });
  };

  const applyDaysCount = (targetDays: number) => {
    const safeDays = Math.max(1, Math.min(30, targetDays));
    setNights(Math.max(1, safeDays - 1));
    setDays((prev) => {
      if (prev.length === safeDays) return prev;
      if (prev.length > safeDays) return prev.slice(0, safeDays);
      const next = [...prev];
      while (next.length < safeDays) {
        const num = next.length + 1;
        next.push({
          dayNumber: num,
          title: `Day ${num}`,
          summary: '',
          mealsIncluded: num === safeDays ? 'Breakfast' : 'Breakfast & Dinner',
          items: [],
        });
      }
      return next;
    });
  };

  const addItemToDay = (dayIdx: number, item: TourItineraryItem) => {
    setDays((prev) =>
      prev.map((d, i) => (i === dayIdx ? { ...d, items: [...d.items, item] } : d))
    );
  };

  const removeItemFromDay = (dayIdx: number, itemIdx: number) => {
    setDays((prev) =>
      prev.map((d, i) =>
        i === dayIdx ? { ...d, items: d.items.filter((_, j) => j !== itemIdx) } : d
      )
    );
  };

  const handleSave = async (createNewVersion = false) => {
    if (!activeVersion) return;
    setSaving(true);
    try {
      const saved = await apiFetch<TourItineraryVersion>(
        `/tour/itineraries/versions/${activeVersion._id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            createNewVersion,
            title,
            nights,
            daysCount: days.length,
            days,
            paxAdults,
            paxChildren,
            pricingMode,
            markupType,
            markupValue,
            discountAmount,
            gstPercent,
          }),
        }
      );
      showToast({
        type: 'success',
        title: `Saved Quote V${saved.versionNumber}`,
      });
      await loadBuilder();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSendQuote = async () => {
    if (!activeVersion || !itinerary) return;
    try {
      await apiFetch(`/tour/itineraries/versions/${activeVersion._id}/send`, {
        method: 'POST',
        body: JSON.stringify({ sendWhatsApp: false }),
      });
      const leadObj = typeof itinerary.leadId === 'object' ? itinerary.leadId : null;
      const url = buildItineraryWhatsAppUrl({
        phone: leadObj?.phone,
        clientName: leadObj?.name,
        itinerary: { ...itinerary, title, nights, daysCount: days.length },
        version: {
          ...activeVersion,
          days,
          paxAdults,
          paxChildren,
          pricingMode,
          sellingPriceTotal: sellingTotal,
          sellingPricePerPerson: perPerson,
        },
      });
      window.open(url, '_blank', 'noopener,noreferrer');
      showToast({
        type: 'success',
        title: `Quote V${activeVersion.versionNumber} ready in WhatsApp`,
        description: leadObj?.phone ? `Client: ${leadObj.phone}` : 'Pick contact in WhatsApp',
      });
      loadBuilder();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Send failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const handleConvertBooking = async () => {
    if (!activeVersion) return;
    try {
      const booking = await apiFetch<{ _id: string; bookingNumber: string }>(
        `/tour/bookings/convert/${activeVersion._id}`,
        { method: 'POST', body: JSON.stringify({}) }
      );
      showToast({ type: 'success', title: `Converted to Booking ${booking.bookingNumber}` });
      router.push(`/tour/bookings/${booking._id}`);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Convert failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  if (loading || !itinerary || !activeVersion) {
    return (
      <div className="rounded-xl border border-borderWarm bg-surface">
        <TableSkeleton rows={6} />
      </div>
    );
  }

  // Live local preview calculation matching backend pricingService
  const internalTotal = days.reduce(
    (sum, d) =>
      sum +
      d.items.reduce((s, item) => {
        const mult = item.pricingBasis === 'per_person' ? (paxAdults + paxChildren * 0.5) * item.quantity : item.quantity;
        return s + Math.round((item.unitCost || 0) * mult);
      }, 0),
    0
  );
  const markupAmt = markupType === 'flat' ? markupValue : Math.round(internalTotal * (markupValue / 100));
  const taxable = Math.max(0, internalTotal + markupAmt - discountAmount);
  const gstAmt = Math.round(taxable * (gstPercent / 100));
  const sellingTotal = taxable + gstAmt;
  const perPerson = pricingMode === 'per_group' ? sellingTotal : Math.ceil(sellingTotal / Math.max(1, paxAdults));
  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/quote/${activeVersion.shareToken}` : `/quote/${activeVersion.shareToken}`;

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borderWarm bg-surface p-4 shadow-card">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-navy-soft px-2 py-0.5 font-mono text-xs font-bold text-navy">
              {itinerary.code}
            </span>
            <input
              disabled={!canWrite}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-8 min-w-[220px] flex-1 max-w-md rounded border border-borderWarm px-2.5 font-heading text-sm font-bold text-ink"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-inkMuted">
            {typeof itinerary.leadId === 'object' && itinerary.leadId ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800 border border-emerald-200">
                Client: {itinerary.leadId.name} ({itinerary.leadId.phone})
              </span>
            ) : (
              <span className="rounded-md bg-canvas px-2 py-0.5 border border-borderWarm">
                {itinerary.isTemplate ? 'Package Template' : 'No Client Linked'}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span>Nights:</span>
              <input
                disabled={!canWrite}
                type="number"
                min={1}
                max={29}
                value={nights}
                onChange={(e) => {
                  const n = Math.max(1, Number(e.target.value) || 1);
                  setNights(n);
                }}
                className="h-7 w-14 rounded border border-borderWarm px-1.5 text-xs font-semibold text-ink"
              />
              <span>Days:</span>
              <input
                disabled={!canWrite}
                type="number"
                min={1}
                max={30}
                value={days.length}
                onChange={(e) => applyDaysCount(Number(e.target.value) || 1)}
                className="h-7 w-14 rounded border border-borderWarm px-1.5 text-xs font-semibold text-ink"
              />
            </span>
            <span className="flex items-center gap-1.5">
              <span>Version:</span>
              {versions.map((v) => (
                <button
                  key={v._id}
                  type="button"
                  onClick={() => selectVersion(v)}
                  className={`rounded-md px-2 py-0.5 font-semibold ${
                    activeVersion._id === v._id
                      ? 'bg-navy text-white'
                      : 'border border-borderWarm bg-canvas text-ink'
                  }`}
                >
                  V{v.versionNumber} ({v.status})
                </button>
              ))}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`${API_BASE}/tour/public/quotes/${activeVersion.shareToken}/pdf`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-borderWarm bg-surface px-3 text-xs font-semibold text-ink hover:bg-mutedSurface"
          >
            <FileDown className="h-3.5 w-3.5" /> PDF
          </a>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(shareUrl);
              showToast({ type: 'success', title: 'Customer share link copied' });
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-borderWarm bg-surface px-3 text-xs font-semibold text-ink hover:bg-mutedSurface"
          >
            <Copy className="h-3.5 w-3.5" /> Copy Link
          </button>
          <a
            href={`/quote/${activeVersion.shareToken}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-borderWarm bg-surface px-3 text-xs font-semibold text-navy hover:bg-navy-soft"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Customer View
          </a>
          {canWrite && (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(false)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy px-3 text-xs font-semibold text-white hover:bg-navy-hover"
              >
                <Save className="h-3.5 w-3.5" /> {activeVersion.status === 'draft' ? 'Save Draft' : 'Save as New V' + (versions.length + 1)}
              </button>
              <button
                type="button"
                onClick={() => void handleSendQuote()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Send on WhatsApp
              </button>
              {!itinerary.isTemplate && (
                <button
                  type="button"
                  onClick={handleConvertBooking}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C5A66A] px-3 text-xs font-bold text-[#172C46] hover:opacity-90"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Convert to Booking
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Day-Wise Builder */}
        <div className="lg:col-span-8 space-y-4">
          {days.map((day, dIdx) => (
            <div key={dIdx} className="rounded-xl border border-borderWarm bg-surface p-4 shadow-card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-1">
                  <span className="rounded-md bg-navy px-2.5 py-1 text-xs font-bold text-white">
                    Day {day.dayNumber}
                  </span>
                  <input
                    disabled={!canWrite}
                    value={day.title}
                    onChange={(e) =>
                      setDays((prev) =>
                        prev.map((d, i) => (i === dIdx ? { ...d, title: e.target.value } : d))
                      )
                    }
                    className="h-8 flex-1 rounded border border-borderWarm px-2.5 text-sm font-semibold"
                  />
                </div>
                <input
                  disabled={!canWrite}
                  value={day.mealsIncluded || ''}
                  onChange={(e) =>
                    setDays((prev) =>
                      prev.map((d, i) => (i === dIdx ? { ...d, mealsIncluded: e.target.value } : d))
                    )
                  }
                  placeholder="Meals (e.g. Breakfast & Dinner)"
                  className="h-8 w-44 rounded border border-borderWarm px-2.5 text-xs"
                />
              </div>

              <textarea
                disabled={!canWrite}
                rows={2}
                value={day.summary || ''}
                onChange={(e) =>
                  setDays((prev) =>
                    prev.map((d, i) => (i === dIdx ? { ...d, summary: e.target.value } : d))
                  )
                }
                placeholder="Day-wise plan summary shown to customer..."
                className="w-full rounded border border-borderWarm p-2 text-xs"
              />

              {/* Items */}
              <div className="space-y-1.5">
                {day.items.map((item, iIdx) => (
                  <div
                    key={iIdx}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-canvas px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="mr-2 rounded bg-surface px-1.5 py-0.5 font-semibold uppercase border border-borderWarm">
                        {item.itemType}
                      </span>
                      <span className="font-semibold text-ink">{item.title}</span>
                      {item.roomCategory && (
                        <span className="ml-1.5 text-inkMuted">
                          ({item.roomCategory} · {item.mealPlan})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-inkMuted">Qty:</span>
                      <input
                        disabled={!canWrite}
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) =>
                          setDays((prev) =>
                            prev.map((d, i) =>
                              i === dIdx
                                ? {
                                    ...d,
                                    items: d.items.map((it, j) =>
                                      j === iIdx ? { ...it, quantity: Number(e.target.value) || 1 } : it
                                    ),
                                  }
                                : d
                            )
                          )
                        }
                        className="h-7 w-14 rounded border border-borderWarm bg-surface px-2 text-xs"
                      />
                      <span className="text-inkMuted">Cost ₹:</span>
                      <input
                        disabled={!canWrite}
                        type="number"
                        min={0}
                        value={item.unitCost}
                        onChange={(e) =>
                          setDays((prev) =>
                            prev.map((d, i) =>
                              i === dIdx
                                ? {
                                    ...d,
                                    items: d.items.map((it, j) =>
                                      j === iIdx ? { ...it, unitCost: Number(e.target.value) || 0 } : it
                                    ),
                                  }
                                : d
                            )
                          )
                        }
                        className="h-7 w-24 rounded border border-borderWarm bg-surface px-2 text-xs font-semibold"
                      />
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => removeItemFromDay(dIdx, iIdx)}
                          className="p-1 text-red-600 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick Master Picker */}
              {canWrite && (
                <div className="flex flex-wrap gap-2 pt-1 text-xs">
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const h = hotels.find((x) => x._id === e.target.value);
                      if (!h) return;
                      const r = h.seasonRates[0];
                      addItemToDay(dIdx, {
                        itemType: 'hotel',
                        masterRefId: h._id,
                        title: h.name,
                        roomCategory: r?.roomCategory || 'Deluxe',
                        mealPlan: r?.mealPlan || 'MAP',
                        pricingBasis: 'per_group',
                        quantity: 1,
                        unitCost: r?.baseRatePerNight || 3500,
                      });
                      e.target.value = '';
                    }}
                    className="h-8 rounded border border-borderWarm bg-surface px-2"
                  >
                    <option value="">+ Add Partner Hotel</option>
                    {hotels.map((h) => (
                      <option key={h._id} value={h._id}>
                        {h.name} (₹{h.seasonRates[0]?.baseRatePerNight || 0})
                      </option>
                    ))}
                  </select>

                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const v = vehicles.find((x) => x._id === e.target.value);
                      if (!v) return;
                      addItemToDay(dIdx, {
                        itemType: 'vehicle',
                        masterRefId: v._id,
                        title: v.name,
                        pricingBasis: 'per_group',
                        quantity: 1,
                        unitCost: v.baseRate + v.driverAllowancePerDay,
                      });
                      e.target.value = '';
                    }}
                    className="h-8 rounded border border-borderWarm bg-surface px-2"
                  >
                    <option value="">+ Add Vehicle</option>
                    {vehicles.map((v) => (
                      <option key={v._id} value={v._id}>
                        {v.name} (₹{v.baseRate + v.driverAllowancePerDay}/day)
                      </option>
                    ))}
                  </select>

                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const a = activities.find((x) => x._id === e.target.value);
                      if (!a) return;
                      addItemToDay(dIdx, {
                        itemType: 'activity',
                        masterRefId: a._id,
                        title: a.title,
                        pricingBasis: a.pricingBasis,
                        quantity: 1,
                        unitCost: a.costPrice,
                      });
                      e.target.value = '';
                    }}
                    className="h-8 rounded border border-borderWarm bg-surface px-2"
                  >
                    <option value="">+ Add Activity</option>
                    {activities.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.title} (₹{a.costPrice})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          ))}

          {canWrite && (
            <button
              type="button"
              onClick={addDay}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-dashed border-navy px-4 text-xs font-semibold text-navy hover:bg-navy-soft"
            >
              <Plus className="h-4 w-4" /> Add Day {days.length + 1}
            </button>
          )}
        </div>

        {/* Right: Internal Cost & Customer Selling Price Panel */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-borderWarm bg-surface p-4 shadow-card space-y-3 text-xs sticky top-20">
            <h3 className="font-heading text-sm font-bold text-ink">
              Pricing &amp; Margin (Internal Cost Hidden from Customer)
            </h3>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="font-semibold text-inkMuted">Adults</label>
                <input disabled={!canWrite} type="number" min={1} value={paxAdults} onChange={(e) => setPaxAdults(Number(e.target.value) || 1)} className="mt-1 h-8 w-full rounded border border-borderWarm px-2" />
              </div>
              <div>
                <label className="font-semibold text-inkMuted">Children</label>
                <input disabled={!canWrite} type="number" min={0} value={paxChildren} onChange={(e) => setPaxChildren(Number(e.target.value) || 0)} className="mt-1 h-8 w-full rounded border border-borderWarm px-2" />
              </div>
              <div>
                <label className="font-semibold text-inkMuted">Mode</label>
                <select disabled={!canWrite} value={pricingMode} onChange={(e) => setPricingMode(e.target.value as 'per_person' | 'per_group')} className="mt-1 h-8 w-full rounded border border-borderWarm px-1.5">
                  <option value="per_person">Per Person</option>
                  <option value="per_group">Per Group</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-semibold text-inkMuted">Markup ({markupType})</label>
                <div className="mt-1 flex gap-1">
                  <select disabled={!canWrite} value={markupType} onChange={(e) => setMarkupType(e.target.value as 'percent' | 'flat')} className="h-8 rounded border border-borderWarm px-1.5">
                    <option value="percent">%</option>
                    <option value="flat">₹</option>
                  </select>
                  <input disabled={!canWrite} type="number" min={0} value={markupValue} onChange={(e) => setMarkupValue(Number(e.target.value) || 0)} className="h-8 w-full rounded border border-borderWarm px-2" />
                </div>
              </div>
              <div>
                <label className="font-semibold text-inkMuted">GST % (Config)</label>
                <input disabled={!canWrite} type="number" min={0} max={28} value={gstPercent} onChange={(e) => setGstPercent(Number(e.target.value) || 0)} className="mt-1 h-8 w-full rounded border border-borderWarm px-2" />
              </div>
            </div>

            <div>
              <label className="font-semibold text-inkMuted">Discount (₹)</label>
              <input disabled={!canWrite} type="number" min={0} value={discountAmount} onChange={(e) => setDiscountAmount(Number(e.target.value) || 0)} className="mt-1 h-8 w-full rounded border border-borderWarm px-2" />
            </div>

            <div className="rounded-lg bg-canvas p-3 space-y-1.5 border border-borderWarm tabular-nums">
              <div className="flex justify-between text-inkMuted">
                <span>Internal Supplier Cost</span>
                <b className="text-ink">₹{internalTotal.toLocaleString('en-IN')}</b>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Agency Markup</span>
                <b>+₹{markupAmt.toLocaleString('en-IN')}</b>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-rose-700">
                  <span>Discount</span>
                  <b>-₹{discountAmount.toLocaleString('en-IN')}</b>
                </div>
              )}
              <div className="flex justify-between text-inkMuted">
                <span>GST ({gstPercent}%)</span>
                <span>+₹{gstAmt.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between border-t border-borderWarm pt-2 text-sm font-bold text-navy">
                <span>Customer Grand Total</span>
                <span>₹{sellingTotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-xs font-semibold text-inkMuted">
                <span>{pricingMode === 'per_group' ? 'Group Quote' : 'Per Adult Rate'}</span>
                <span>₹{perPerson.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
