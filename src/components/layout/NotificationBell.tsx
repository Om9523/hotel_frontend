'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNotifications } from '@/context/NotificationContext';

export function NotificationBell({ onDarkHeader = false }: { onDarkHeader?: boolean }) {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Notifications"
        className={`relative flex h-9 w-9 items-center justify-center rounded-lg border transition ${
          onDarkHeader
            ? 'border-white/20 bg-white/10 text-white hover:bg-white/15'
            : 'border-borderWarm bg-surface text-ink hover:bg-mutedSurface'
        }`}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 animate-slide-right rounded-xl border border-borderWarm bg-surface text-ink shadow-soft z-50">
          <div className="flex items-center justify-between border-b border-borderWarm px-4 py-3">
            <span className="text-sm font-semibold text-ink">
              Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-navy hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-borderWarm">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-inkMuted">
                No notifications yet.
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n._id}
                  type="button"
                  onClick={() => !n.isRead && markAsRead(n._id)}
                  className={`w-full text-left px-4 py-3 transition hover:bg-mutedSurface/60 ${
                    !n.isRead ? 'bg-brass-soft' : 'bg-surface'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-ink">{n.title}</p>
                    {!n.isRead && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brass" />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-inkMuted leading-relaxed">
                    {n.message}
                  </p>
                  <p className="mt-1 text-[11px] text-inkMuted/75">
                    {new Date(n.createdAt).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
