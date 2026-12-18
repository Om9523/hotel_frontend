'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch, ApiClientError } from '@/lib/api';
import { TourItinerary, TourLead } from '@/lib/tourTypes';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, TableSkeleton } from '@/components/ui/Feedback';
import { Plus, FileText, Search, MessageCircle } from 'lucide-react';
import { buildItineraryWhatsAppUrl } from '@/lib/whatsappShare';

export default function TourItinerariesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [items, setItems] = useState<TourItinerary[]>([]);
  const [templates, setTemplates] = useState<TourItinerary[]>([]);
  const [leads, setLeads] = useState<TourLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<'all' | 'quotes' | 'templates'>('all');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    title: '',
    isTemplate: false,
    templateId: '',
    leadId: '',
    clientName: '',
    clientPhone: '',
    nights: 3,
    daysCount: 4,
    paxAdults: 2,
    pricingMode: 'per_person' as 'per_person' | 'per_group',
  });

  const canWrite = user?.role === 'manager' || user?.role === 'sales_agent';

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filterMode === 'quotes') params.set('isTemplate', 'false');
      if (filterMode === 'templates') params.set('isTemplate', 'true');
      if (search) params.set('search', search);

      const [allRes, tplRes, leadRes] = await Promise.all([
        apiFetch<TourItinerary[]>(`/tour/itineraries${params.size ? `?${params}` : ''}`),
        apiFetch<TourItinerary[]>('/tour/itineraries?isTemplate=true'),
        apiFetch<{ items: TourLead[] }>('/tour/leads?limit=50'),
      ]);
      setItems(allRes);
      setTemplates(tplRes);
      setLeads(leadRes.items);
    } catch {
      showToast({ type: 'error', title: 'Failed to load itineraries' });
    } finally {
      setLoading(false);
    }
  }, [filterMode, search, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ itinerary: TourItinerary }>('/tour/itineraries', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          templateId: form.templateId || null,
          leadId: form.isTemplate ? null : form.leadId || null,
        }),
      });
      showToast({ type: 'success', title: 'Itinerary created' });
      setCreateOpen(false);
      router.push(`/tour/itineraries/${res.itinerary._id}`);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Create failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const handleSendWhatsAppQuote = async (item: TourItinerary) => {
    const leadObj = typeof item.leadId === 'object' ? item.leadId : null;
    if (!item.activeVersionId) return;
    if (item.activeVersionId.status === 'draft') {
      await apiFetch(`/tour/itineraries/versions/${item.activeVersionId._id}/send`, {
        method: 'POST',
        body: JSON.stringify({ sendWhatsApp: false }),
      }).catch(() => {});
    }
    const url = buildItineraryWhatsAppUrl({
      phone: leadObj?.phone,
      clientName: leadObj?.name,
      itinerary: item,
      version: item.activeVersionId,
    });
    window.open(url, '_blank', 'noopener,noreferrer');
    showToast({ type: 'success', title: 'Opening itinerary in WhatsApp' });
    loadData();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-inkMuted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code or title..."
              className="h-9 w-56 rounded-lg border border-borderWarm bg-surface pl-9 pr-3 text-sm"
            />
          </div>
          {(['all', 'quotes', 'templates'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setFilterMode(mode)}
              className={`h-9 rounded-lg px-3 text-xs font-semibold capitalize ${
                filterMode === mode
                  ? 'bg-navy text-white'
                  : 'border border-borderWarm bg-surface text-inkMuted'
              }`}
            >
              {mode === 'all' ? 'All' : mode === 'quotes' ? 'Customer Quotes' : 'Package Templates'}
            </button>
          ))}
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy px-3.5 text-xs font-semibold text-white hover:bg-navy-hover"
          >
            <Plus className="h-4 w-4" />
            New Quote / Package
          </button>
        )}
      </div>

      {loading ? (
        <div className="rounded-xl border border-borderWarm bg-surface">
          <TableSkeleton rows={5} />
        </div>
      ) : items.length === 0 ? (
        <EmptyState title="No itineraries or quotes yet" />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-borderWarm bg-surface shadow-card">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-borderWarm bg-canvas text-[11px] font-semibold uppercase text-inkMuted">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Title &amp; Type</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Version &amp; Status</th>
                <th className="px-4 py-3">Selling Price</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {items.map((item) => (
                <tr key={item._id} className="hover:bg-mutedSurface/40">
                  <td className="px-4 py-3 font-mono font-bold text-navy">{item.code}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-ink">{item.title}</div>
                    <div className="text-xs text-inkMuted">
                      {item.isTemplate
                        ? 'Ready Package Template'
                        : typeof item.leadId === 'object' && item.leadId
                          ? `Client: ${item.leadId.name} (${item.leadId.phone})`
                          : 'Custom Quote (No Client Linked)'}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {item.nights}N / {item.daysCount}D
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {item.activeVersionId ? (
                      <span className="rounded-full bg-canvas px-2.5 py-0.5 font-semibold uppercase border border-borderWarm">
                        V{item.activeVersionId.versionNumber} · {item.activeVersionId.status}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3 font-bold tabular-nums">
                    ₹{(item.activeVersionId?.sellingPriceTotal || 0).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    {!item.isTemplate && item.activeVersionId && (
                      <button
                        type="button"
                        onClick={() => void handleSendWhatsAppQuote(item)}
                        title={
                          typeof item.leadId === 'object' && item.leadId?.phone
                            ? `Send on WhatsApp (${item.leadId.phone})`
                            : 'Send on WhatsApp'
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </button>
                    )}
                    <Link
                      href={`/tour/itineraries/${item._id}`}
                      className="inline-flex h-8 items-center gap-1 rounded-md bg-navy px-3 text-xs font-semibold text-white hover:bg-navy-hover"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Open Builder
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Quotation or Template">
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={form.isTemplate}
                onChange={(e) => setForm({ ...form, isTemplate: e.target.checked })}
              />
              Save as Ready Package Template
            </label>
          </div>
          {!form.isTemplate && (
            <>
              <div>
                <label className="block font-semibold uppercase text-inkMuted">Select Existing Lead</label>
                <select
                  value={form.leadId}
                  onChange={(e) => {
                    const ld = leads.find((l) => l._id === e.target.value);
                    setForm({
                      ...form,
                      leadId: e.target.value,
                      clientName: ld?.name || '',
                      clientPhone: ld?.phone || '',
                      title: ld ? `${ld.name} — ${ld.packageLabel || ld.destinationInterest || 'Tour'}` : form.title,
                      paxAdults: ld?.paxAdults || 2,
                      nights: ld?.nights || form.nights,
                      daysCount: ld?.days || form.daysCount,
                    });
                  }}
                  className="mt-1 h-9 w-full rounded border border-borderWarm px-2 text-sm"
                >
                  <option value="">-- Or Enter New Client Below --</option>
                  {leads.map((l) => (
                    <option key={l._id} value={l._id}>
                      {l.name} ({l.phone}) — {l.packageLabel || l.destinationInterest}
                    </option>
                  ))}
                </select>
              </div>
              {!form.leadId && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold uppercase text-inkMuted">Client Name *</label>
                    <input
                      required={!form.isTemplate && !form.leadId}
                      placeholder="e.g. Rahul Verma"
                      value={form.clientName}
                      onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                      className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold uppercase text-inkMuted">Client Mobile *</label>
                    <input
                      required={!form.isTemplate && !form.leadId}
                      placeholder="10-digit WhatsApp no."
                      value={form.clientPhone}
                      onChange={(e) => setForm({ ...form, clientPhone: e.target.value })}
                      className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
                    />
                  </div>
                </div>
              )}
            </>
          )}
          <div>
            <label className="block font-semibold uppercase text-inkMuted">Clone from Package Template</label>
            <select
              value={form.templateId}
              onChange={(e) => {
                const tpl = templates.find((t) => t._id === e.target.value);
                setForm({
                  ...form,
                  templateId: e.target.value,
                  nights: tpl?.nights || form.nights,
                  daysCount: tpl?.daysCount || form.daysCount,
                  title: form.title || (tpl ? tpl.title : ''),
                });
              }}
              className="mt-1 h-9 w-full rounded border border-borderWarm px-2 text-sm"
            >
              <option value="">Blank Custom Itinerary</option>
              {templates.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.code} · {t.title} ({t.nights}N/{t.daysCount}D)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold uppercase text-inkMuted">Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="mt-1 h-9 w-full rounded border border-borderWarm px-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-semibold uppercase text-inkMuted">Nights</label>
              <input
                type="number"
                min={1}
                value={form.nights}
                onChange={(e) => {
                  const n = Math.max(1, Number(e.target.value) || 1);
                  setForm({ ...form, nights: n, daysCount: n + 1 });
                }}
                className="mt-1 h-9 w-full rounded border border-borderWarm px-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold uppercase text-inkMuted">Days</label>
              <input
                type="number"
                min={1}
                value={form.daysCount}
                onChange={(e) => setForm({ ...form, daysCount: Math.max(1, Number(e.target.value) || 1) })}
                className="mt-1 h-9 w-full rounded border border-borderWarm px-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold uppercase text-inkMuted">Adults</label>
              <input type="number" min={1} value={form.paxAdults} onChange={(e) => setForm({ ...form, paxAdults: Math.max(1, Number(e.target.value) || 1) })} className="mt-1 h-9 w-full rounded border border-borderWarm px-2.5 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="h-9 rounded-lg border border-borderWarm px-4 text-sm">Cancel</button>
            <button type="submit" className="h-9 rounded-lg bg-navy px-4 text-sm font-semibold text-white">Create &amp; Edit</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
