'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, ApiClientError } from '@/lib/api';
import { TourItinerary, TourLead, TourLeadStage } from '@/lib/tourTypes';
import { User } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, TableSkeleton } from '@/components/ui/Feedback';
import { Plus, Search, MessageSquare, FileText, Phone, MessageCircle } from 'lucide-react';
import { buildItineraryWhatsAppUrl, buildLeadGreetingWhatsAppUrl } from '@/lib/whatsappShare';

const STAGES: Array<{ value: TourLeadStage; label: string; color: string }> = [
  { value: 'new', label: 'New', color: 'bg-blue-100 text-blue-800' },
  { value: 'contacted', label: 'Contacted', color: 'bg-sky-100 text-sky-800' },
  { value: 'requirement_collected', label: 'Req Collected', color: 'bg-indigo-100 text-indigo-800' },
  { value: 'itinerary_sent', label: 'Itinerary Sent', color: 'bg-amber-100 text-amber-800' },
  { value: 'negotiation', label: 'Negotiation', color: 'bg-purple-100 text-purple-800' },
  { value: 'booked', label: 'Booked', color: 'bg-emerald-100 text-emerald-800' },
  { value: 'lost', label: 'Lost', color: 'bg-rose-100 text-rose-800' },
];

export default function TourLeadsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [leads, setLeads] = useState<TourLead[]>([]);
  const [packages, setPackages] = useState<TourItinerary[]>([]);
  const [agents, setAgents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [stageFilter, setStageFilter] = useState('');
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<TourLead | null>(null);
  const [leadQuotes, setLeadQuotes] = useState<TourItinerary[]>([]);

  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    source: 'whatsapp' as TourLead['source'],
    selectedPackageId: '',
    destinationInterest: '',
    nights: 3,
    days: 4,
    paxAdults: 2,
    paxChildren: 0,
    budget: 0,
    travelStartDate: '',
    rawInquiryText: '',
  });
  const [noteText, setNoteText] = useState('');
  const [lostReasonInput, setLostReasonInput] = useState('');
  const [saving, setSaving] = useState(false);

  const canWrite = user?.role === 'manager' || user?.role === 'sales_agent';

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (stageFilter) params.set('stage', stageFilter);
      if (search) params.set('search', search);
      const [leadRes, pkgRes] = await Promise.all([
        apiFetch<{ items: TourLead[] }>(`/tour/leads${params.size ? `?${params}` : ''}`),
        apiFetch<TourItinerary[]>('/tour/itineraries?isTemplate=true'),
      ]);
      setLeads(leadRes.items);
      setPackages(pkgRes);
      if (user?.role === 'manager' || user?.role === 'super_admin') {
        const users = await apiFetch<User[]>('/users?isActive=true');
        setAgents(users.filter((u) => u.role === 'sales_agent' || u.role === 'manager'));
      }
    } catch {
      showToast({ type: 'error', title: 'Failed to load leads' });
    } finally {
      setLoading(false);
    }
  }, [stageFilter, search, user?.role, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openLeadDetail = async (lead: TourLead) => {
    try {
      const detail = await apiFetch<{ lead: TourLead; itineraries: TourItinerary[] }>(
        `/tour/leads/${lead._id}`
      );
      setSelectedLead(detail.lead);
      setLeadQuotes(detail.itineraries);
      setLostReasonInput(detail.lead.lostReason || '');
    } catch {
      showToast({ type: 'error', title: 'Failed to load lead details' });
    }
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/tour/leads', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          selectedPackageId: form.selectedPackageId || null,
          travelStartDate: form.travelStartDate || null,
        }),
      });
      showToast({ type: 'success', title: 'Lead captured & auto-assigned' });
      setCreateOpen(false);
      setForm({
        name: '',
        phone: '',
        email: '',
        source: 'whatsapp',
        selectedPackageId: '',
        destinationInterest: '',
        nights: 3,
        days: 4,
        paxAdults: 2,
        paxChildren: 0,
        budget: 0,
        travelStartDate: '',
        rawInquiryText: '',
      });
      loadData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Create failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStageChange = async (leadId: string, stage: TourLeadStage) => {
    try {
      const updated = await apiFetch<TourLead>(`/tour/leads/${leadId}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ stage, lostReason: stage === 'lost' ? lostReasonInput : '' }),
      });
      showToast({ type: 'success', title: `Stage updated to ${stage.replace('_', ' ')}` });
      if (selectedLead?._id === leadId) setSelectedLead(updated);
      loadData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Stage update failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const handleAddNote = async () => {
    if (!selectedLead || !noteText.trim()) return;
    try {
      await apiFetch(`/tour/leads/${selectedLead._id}/notes`, {
        method: 'POST',
        body: JSON.stringify({ text: noteText }),
      });
      setNoteText('');
      openLeadDetail(selectedLead);
    } catch {
      showToast({ type: 'error', title: 'Failed to add note' });
    }
  };

  const handleQuickCreateQuote = async (lead: TourLead) => {
    try {
      const pkgId =
        typeof lead.selectedPackageId === 'object'
          ? lead.selectedPackageId?._id
          : lead.selectedPackageId;
      const res = await apiFetch<{ itinerary: TourItinerary }>('/tour/itineraries', {
        method: 'POST',
        body: JSON.stringify({
          title: `${lead.name} — ${lead.packageLabel || lead.destinationInterest || 'Custom Tour'}`,
          templateId: pkgId || null,
          leadId: lead._id,
          nights: lead.nights || 3,
          daysCount: lead.days || 4,
          paxAdults: lead.paxAdults || 2,
          paxChildren: lead.paxChildren || 0,
        }),
      });
      showToast({ type: 'success', title: 'Quote V1 created from package' });
      router.push(`/tour/itineraries/${res.itinerary._id}`);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to create quote',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const handleSendLeadOnWhatsApp = async (lead: TourLead, specificQuote?: TourItinerary) => {
    const quote = specificQuote || lead.latestItinerary;
    if (quote?.activeVersionId) {
      if (quote.activeVersionId.status === 'draft') {
        await apiFetch(`/tour/itineraries/versions/${quote.activeVersionId._id}/send`, {
          method: 'POST',
          body: JSON.stringify({ sendWhatsApp: false }),
        }).catch(() => {});
      }
      const url = buildItineraryWhatsAppUrl({
        phone: lead.phone,
        clientName: lead.name,
        itinerary: quote,
        version: quote.activeVersionId,
      });
      window.open(url, '_blank', 'noopener,noreferrer');
      showToast({ type: 'success', title: `Opening WhatsApp for ${lead.name}` });
      loadData();
      return;
    }

    const url = buildLeadGreetingWhatsAppUrl({
      phone: lead.phone,
      clientName: lead.name,
      packageName: lead.packageLabel || lead.destinationInterest,
    });
    window.open(url, '_blank', 'noopener,noreferrer');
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
              placeholder="Search name, phone, package..."
              className="h-9 w-64 rounded-lg border border-borderWarm bg-surface pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="h-9 rounded-lg border border-borderWarm bg-surface px-3 text-sm"
          >
            <option value="">All Stages</option>
            {STAGES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy px-3.5 text-xs font-semibold text-white hover:bg-navy-hover"
          >
            <Plus className="h-4 w-4" />
            Add Lead
          </button>
        )}
      </div>

      {loading ? (
        <div className="rounded-xl border border-borderWarm bg-surface">
          <TableSkeleton rows={6} />
        </div>
      ) : leads.length === 0 ? (
        <EmptyState title="No tour leads found" description="Click Add Lead to record a client inquiry, build an itinerary, and send it on WhatsApp." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-borderWarm bg-surface shadow-card">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-borderWarm bg-canvas text-[11px] font-semibold uppercase text-inkMuted">
              <tr>
                <th className="px-4 py-3">Lead</th>
                <th className="px-4 py-3">Package / Duration</th>
                <th className="px-4 py-3">Pax &amp; Source</th>
                <th className="px-4 py-3">Agent</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderWarm">
              {leads.map((lead) => {
                const st = STAGES.find((s) => s.value === lead.stage) || STAGES[0];
                const handleSendLeadOnWhatsApp = async (lead: TourLead, specificQuote?: TourItinerary) => {
    const quote = specificQuote || lead.latestItinerary;
    if (quote?.activeVersionId) {
      if (quote.activeVersionId.status === 'draft') {
        await apiFetch(`/tour/itineraries/versions/${quote.activeVersionId._id}/send`, {
          method: 'POST',
          body: JSON.stringify({ sendWhatsApp: false }),
        }).catch(() => {});
      }
      const url = buildItineraryWhatsAppUrl({
        phone: lead.phone,
        clientName: lead.name,
        itinerary: quote,
        version: quote.activeVersionId,
      });
      window.open(url, '_blank', 'noopener,noreferrer');
      showToast({ type: 'success', title: `Opening WhatsApp for ${lead.name}` });
      loadData();
      return;
    }

    const url = buildLeadGreetingWhatsAppUrl({
      phone: lead.phone,
      clientName: lead.name,
      packageName: lead.packageLabel || lead.destinationInterest,
    });
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
                  <tr key={lead._id} className="hover:bg-mutedSurface/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{lead.name}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-inkMuted">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" /> {lead.phone}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleSendLeadOnWhatsApp(lead)}
                          title={
                            lead.latestItinerary?.activeVersionId
                              ? `Send Itinerary (${lead.latestItinerary.code}) on WhatsApp`
                              : 'Chat on WhatsApp'
                          }
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                            lead.latestItinerary?.activeVersionId
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          <MessageCircle className="h-3 w-3" />
                          {lead.latestItinerary?.activeVersionId ? 'Send Itinerary' : 'WhatsApp'}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">
                        {lead.packageLabel || lead.destinationInterest || 'Custom Inquiry'}
                      </div>
                      {lead.nights > 0 && (
                        <div className="text-xs text-inkMuted">
                          {lead.nights}N / {lead.days}D
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-inkMuted">
                      <div>
                        {lead.paxAdults}A{lead.paxChildren ? ` + ${lead.paxChildren}C` : ''}
                      </div>
                      <div className="uppercase">{lead.source}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink">
                      {lead.assignedTo?.name || 'Unassigned'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st.color}`}>
                        {st.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openLeadDetail(lead)}
                        className="rounded-md border border-borderWarm px-2.5 py-1 text-xs font-medium text-ink hover:bg-mutedSurface"
                      >
                        Details
                      </button>
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => handleQuickCreateQuote(lead)}
                          className="inline-flex items-center gap-1 rounded-md bg-navy px-2.5 py-1 text-xs font-semibold text-white hover:bg-navy-hover"
                        >
                          <FileText className="h-3 w-3" />
                          Quote
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Manual Create Lead Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Capture Tour Lead">
        <form onSubmit={handleCreateLead} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">Client Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-borderWarm px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">Mobile *</label>
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-borderWarm px-3 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">Source</label>
              <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value as TourLead['source'] })} className="mt-1 h-9 w-full rounded-md border border-borderWarm px-2.5 text-sm">
                <option value="whatsapp">WhatsApp</option>
                <option value="website">Website Form</option>
                <option value="call">Phone Call</option>
                <option value="walkin">Walk-in</option>
                <option value="referral">Referral</option>
                <option value="ads">Ads</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">Ready Package</label>
              <select
                value={form.selectedPackageId}
                onChange={(e) => {
                  const pkg = packages.find((p) => p._id === e.target.value);
                  setForm({
                    ...form,
                    selectedPackageId: e.target.value,
                    nights: pkg?.nights || form.nights,
                    days: pkg?.daysCount || form.days,
                    destinationInterest: pkg?.title || form.destinationInterest,
                  });
                }}
                className="mt-1 h-9 w-full rounded-md border border-borderWarm px-2.5 text-sm"
              >
                <option value="">Custom / Not Decided</option>
                {packages.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title} ({p.nights}N/{p.daysCount}D)
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">Nights</label>
              <input type="number" min={0} value={form.nights} onChange={(e) => setForm({ ...form, nights: Number(e.target.value) })} className="mt-1 h-9 w-full rounded-md border border-borderWarm px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">Days</label>
              <input type="number" min={0} value={form.days} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })} className="mt-1 h-9 w-full rounded-md border border-borderWarm px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-inkMuted">Adults</label>
              <input type="number" min={1} value={form.paxAdults} onChange={(e) => setForm({ ...form, paxAdults: Number(e.target.value) })} className="mt-1 h-9 w-full rounded-md border border-borderWarm px-3 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-inkMuted">Pre-Filled / Inquiry Text</label>
            <textarea rows={2} value={form.rawInquiryText} onChange={(e) => setForm({ ...form, rawInquiryText: e.target.value })} className="mt-1 w-full rounded-md border border-borderWarm p-2.5 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="h-9 rounded-lg border border-borderWarm px-4 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="h-9 rounded-lg bg-navy px-4 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save & Auto-Assign'}</button>
          </div>
        </form>
      </Modal>

      {/* Lead Detail Modal */}
      <Modal
        open={Boolean(selectedLead)}
        onClose={() => setSelectedLead(null)}
        title={selectedLead ? `${selectedLead.name} (${selectedLead.leadCode})` : 'Lead'}
        subtitle={selectedLead ? `${selectedLead.phone} · ${selectedLead.packageLabel || selectedLead.destinationInterest}` : ''}
        maxWidth="max-w-2xl"
      >
        {selectedLead && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-canvas p-3">
              <div>
                <p className="font-semibold text-ink">Pipeline Stage</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {STAGES.map((st) => (
                    <button
                      key={st.value}
                      type="button"
                      disabled={!canWrite}
                      onClick={() => handleStageChange(selectedLead._id, st.value)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                        selectedLead.stage === st.value
                          ? 'bg-navy text-white border-navy'
                          : 'bg-surface text-inkMuted border-borderWarm hover:bg-mutedSurface'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
              {canWrite && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => router.push('/tour/inbox')}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-borderWarm bg-surface px-2.5 font-semibold text-ink"
                  >
                    <MessageSquare className="h-3.5 w-3.5" /> Inbox
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickCreateQuote(selectedLead)}
                    className="inline-flex h-8 items-center gap-1 rounded-md bg-navy px-2.5 font-semibold text-white"
                  >
                    <FileText className="h-3.5 w-3.5" /> New Quote
                  </button>
                </div>
              )}
            </div>

            {canWrite && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-inkMuted">Lost Reason (if marking Lost)</label>
                  <input
                    value={lostReasonInput}
                    onChange={(e) => setLostReasonInput(e.target.value)}
                    placeholder="e.g. Budget issue / Booked elsewhere"
                    className="mt-1 h-8 w-full rounded border border-borderWarm px-2.5"
                  />
                </div>
                {agents.length > 0 && (
                  <div>
                    <label className="block font-semibold text-inkMuted">Assigned Sales Agent</label>
                    <select
                      value={selectedLead.assignedTo?._id || ''}
                      onChange={async (e) => {
                        await apiFetch(`/tour/leads/${selectedLead._id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ assignedTo: e.target.value }),
                        });
                        openLeadDetail(selectedLead);
                        loadData();
                      }}
                      className="mt-1 h-8 w-full rounded border border-borderWarm px-2"
                    >
                      {agents.map((a) => (
                        <option key={a._id || a.id} value={a._id || a.id}>
                          {a.name} ({a.employeeCode})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            <div>
              <h4 className="font-semibold uppercase text-inkMuted mb-1.5">Quotations ({leadQuotes.length})</h4>
              {leadQuotes.length === 0 ? (
                <p className="text-inkMuted">No quotes created for this lead yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {leadQuotes.map((q) => (
                    <div
                      key={q._id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-borderWarm px-3 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => router.push(`/tour/itineraries/${q._id}`)}
                        className="text-left hover:underline"
                      >
                        <span className="font-semibold text-ink">
                          {q.code} · {q.title}
                        </span>
                        <span className="ml-2 font-bold text-navy">
                          V{q.activeVersionId?.versionNumber || 1} · ₹{(q.activeVersionId?.sellingPriceTotal || 0).toLocaleString('en-IN')} ({q.activeVersionId?.status})
                        </span>
                      </button>
                      {q.activeVersionId && (
                        <button
                          type="button"
                          onClick={() => void handleSendLeadOnWhatsApp(selectedLead, q)}
                          className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          <MessageCircle className="h-3 w-3" />
                          Send on WhatsApp
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="font-semibold uppercase text-inkMuted mb-1.5">Notes &amp; Follow-up Log</h4>
              {canWrite && (
                <div className="flex gap-2 mb-2">
                  <input
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Add call summary or follow-up note..."
                    className="h-8 flex-1 rounded border border-borderWarm px-2.5"
                  />
                  <button
                    type="button"
                    onClick={handleAddNote}
                    className="h-8 rounded bg-navy px-3 font-semibold text-white"
                  >
                    Add Note
                  </button>
                </div>
              )}
              <div className="max-h-40 overflow-y-auto space-y-1.5">
                {(selectedLead.notes || []).map((n) => (
                  <div key={n._id} className="rounded bg-canvas px-2.5 py-1.5">
                    <span className="font-medium text-ink">{n.text}</span>
                    <span className="ml-2 text-[11px] text-inkMuted">
                      {new Date(n.addedAt).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
