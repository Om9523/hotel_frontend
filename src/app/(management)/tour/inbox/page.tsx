'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { io } from 'socket.io-client';
import { apiFetch, ApiClientError, getAccessToken } from '@/lib/api';
import { TourConversation, TourMessage, TourItinerary } from '@/lib/tourTypes';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { EmptyState } from '@/components/ui/Feedback';
import { Send, Clock, FileText, Sparkles, Lock } from 'lucide-react';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';

export default function TourInboxPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [conversations, setConversations] = useState<TourConversation[]>([]);
  const [activeConv, setActiveConv] = useState<TourConversation | null>(null);
  const [messages, setMessages] = useState<TourMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [templateName, setTemplateName] = useState('itinerary_followup_v1');
  const [sending, setSending] = useState(false);

  const canWrite = user?.role === 'manager' || user?.role === 'sales_agent';

  const loadConversations = useCallback(async () => {
    try {
      const list = await apiFetch<TourConversation[]>('/tour/conversations');
      setConversations(list);
      if (!activeConv && list.length > 0) {
        void openThread(list[0]._id);
      }
    } catch {
      showToast({ type: 'error', title: 'Failed to load inbox' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openThread = async (convId: string) => {
    try {
      const data = await apiFetch<{ conversation: TourConversation; messages: TourMessage[] }>(
        `/tour/conversations/${convId}/messages`
      );
      setActiveConv(data.conversation);
      setMessages(data.messages);
      setConversations((prev) =>
        prev.map((c) => (c._id === convId ? { ...c, unreadCount: 0 } : c))
      );
    } catch {
      showToast({ type: 'error', title: 'Failed to load messages' });
    }
  };

  useEffect(() => {
    loadConversations();
    const token = getAccessToken();
    const socket = io(SOCKET_URL, {
      withCredentials: true,
      auth: token ? { token } : undefined,
      transports: ['websocket', 'polling'],
    });
    socket.on('tour:message', (evt: { conversationId: string }) => {
      void loadConversations();
      if (activeConv && evt.conversationId === activeConv._id) {
        void openThread(evt.conversationId);
      }
    });
    return () => {
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSend = async (e: React.FormEvent, asTemplate = false) => {
    e.preventDefault();
    if (!activeConv) return;
    if (!asTemplate && !draft.trim()) return;
    setSending(true);
    try {
      await apiFetch(`/tour/conversations/${activeConv._id}/send`, {
        method: 'POST',
        body: JSON.stringify(
          asTemplate
            ? { messageType: 'template', templateName, body: `[Template: ${templateName}]` }
            : { messageType: 'text', body: draft.trim() }
        ),
      });
      setDraft('');
      await openThread(activeConv._id);
      await loadConversations();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Message failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    } finally {
      setSending(false);
    }
  };

  const handleLoadPackageQuote = async () => {
    const lead = activeConv?.leadId;
    if (!lead) return;
    try {
      const res = await apiFetch<{ itinerary: TourItinerary }>('/tour/itineraries', {
        method: 'POST',
        body: JSON.stringify({
          title: `${lead.name} — ${lead.packageLabel || lead.destinationInterest || 'Holiday Plan'}`,
          templateId:
            typeof lead.selectedPackageId === 'object'
              ? lead.selectedPackageId?._id
              : lead.selectedPackageId || null,
          leadId: lead._id,
          nights: lead.nights || 3,
          daysCount: lead.days || 4,
          paxAdults: lead.paxAdults || 2,
        }),
      });
      showToast({ type: 'success', title: 'Package loaded into Quote Builder' });
      router.push(`/tour/itineraries/${res.itinerary._id}`);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not create quote',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[72vh]">
      {/* Left: Conversations List */}
      <div className="lg:col-span-4 rounded-xl border border-borderWarm bg-surface flex flex-col overflow-hidden">
        <div className="border-b border-borderWarm px-4 py-3 flex items-center justify-between">
          <h3 className="font-heading text-sm font-bold text-ink">
            Shared WhatsApp Inbox ({conversations.length})
          </h3>
          <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200">
            <Sparkles className="h-3 w-3" /> Cloud API Adapter Ready
          </span>
        </div>
        <div className="flex-1 overflow-y-auto divide-y divide-borderWarm">
          {conversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-inkMuted">
              No conversations yet. Use Leads CRM to test a pre-filled WhatsApp inquiry.
            </div>
          ) : (
            conversations.map((c) => (
              <button
                key={c._id}
                type="button"
                onClick={() => openThread(c._id)}
                className={`w-full px-4 py-3 text-left transition-colors ${
                  activeConv?._id === c._id ? 'bg-navy-soft/60' : 'hover:bg-mutedSurface/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-ink truncate">
                    {c.leadId?.name || c.waPhone}
                  </span>
                  {c.unreadCount > 0 && (
                    <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {c.unreadCount}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-inkMuted">{c.lastMessagePreview}</p>
                <div className="mt-1 flex items-center justify-between text-[10px] text-inkMuted">
                  <span>{c.leadId?.packageLabel || c.waPhone}</span>
                  <span className={c.windowOpen ? 'text-emerald-700 font-semibold' : 'text-amber-700'}>
                    {c.windowOpen ? '24h Open' : 'Template Only'}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Right: Active Thread + Lead Package Card */}
      <div className="lg:col-span-8 rounded-xl border border-borderWarm bg-surface flex flex-col overflow-hidden">
        {!activeConv ? (
          <div className="flex-1 flex items-center justify-center p-8">
            <EmptyState title="Select a conversation" description="View messages and reply or generate a package quote in 1 click." />
          </div>
        ) : (
          <>
            <div className="border-b border-borderWarm bg-canvas px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-sm font-bold text-ink">
                  {activeConv.leadId?.name} · {activeConv.waPhone}
                </h3>
                <p className="text-xs text-inkMuted">
                  Package: <b>{activeConv.leadId?.packageLabel || 'Custom'}</b> ·{' '}
                  {activeConv.leadId?.nights || 0}N/{activeConv.leadId?.days || 0}D ·{' '}
                  {activeConv.leadId?.paxAdults || 2} Adults
                </p>
              </div>
              {canWrite && (
                <button
                  type="button"
                  onClick={handleLoadPackageQuote}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-navy px-3 text-xs font-semibold text-white hover:bg-navy-hover"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Load Package -&gt; Quote
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-canvas/50 max-h-[46vh]">
              {messages.map((m) => (
                <div
                  key={m._id}
                  className={`flex ${m.direction === 'outbound' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[78%] rounded-xl px-3.5 py-2 text-xs shadow-xs ${
                      m.direction === 'outbound'
                        ? 'bg-navy text-white'
                        : 'border border-borderWarm bg-surface text-ink'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.body}</p>
                    <p
                      className={`mt-1 text-[10px] ${
                        m.direction === 'outbound' ? 'text-slate-300' : 'text-inkMuted'
                      }`}
                    >
                      {new Date(m.createdAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · {m.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {canWrite && (
              <div className="border-t border-borderWarm p-3 bg-surface">
                {activeConv.windowOpen ? (
                  <form onSubmit={(e) => handleSend(e, false)} className="flex gap-2">
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Type reply within 24h WhatsApp window..."
                      className="h-9 flex-1 rounded-lg border border-borderWarm px-3 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={sending}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send
                    </button>
                  </form>
                ) : (
                  <form onSubmit={(e) => handleSend(e, true)} className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
                      <Lock className="h-3.5 w-3.5" />
                      <Clock className="h-3.5 w-3.5" />
                      24h Window Closed — Send Approved Template:
                    </span>
                    <select
                      value={templateName}
                      onChange={(e) => setTemplateName(e.target.value)}
                      className="h-9 rounded-lg border border-borderWarm px-2.5 text-xs"
                    >
                      <option value="itinerary_followup_v1">itinerary_followup_v1</option>
                      <option value="payment_reminder_v1">payment_reminder_v1</option>
                      <option value="post_trip_feedback_v1">post_trip_feedback_v1</option>
                    </select>
                    <button
                      type="submit"
                      disabled={sending}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy px-3.5 text-xs font-semibold text-white"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send Template
                    </button>
                  </form>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
